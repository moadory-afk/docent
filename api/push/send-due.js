// 반값여행 알림 서버 발송 (Vercel Cron, 매일 00:00 UTC = 09:00 KST).
// 앱을 열지 않아도 신청 마감 하루 전·당일 / 정산 마감 이틀 전~당일에
// 웹푸시를 한 번씩 보낸다. 기기 알림과 last_notified_on 표시를 공유해
// 같은 날 중복 발송을 막는다.
//
// 필요한 서버 환경변수 (Vercel 프로젝트 설정):
//   VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY  scripts/generate-vapid.mjs로 생성
//   VAPID_SUBJECT                         예: mailto:관리자메일 (선택, 기본값 있음)
//   SUPABASE_SERVICE_ROLE_KEY 또는 SUPABASE_SECRET_KEY
//   CRON_SECRET                           크론 호출 인증 (없으면 발송 거부)
// DB: supabase/migrations/20261216_web_push.sql 적용 필요.
const { sendWebPush } = require('./_webpush');

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  'https://haahkptfgfkqyhazoqmu.supabase.co';

function kstTodayStr(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function diffDays(fromStr, toStr) {
  const parse = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((parse(toStr) - parse(fromStr)) / 86400000);
}

function isDue(reminder, todayStr) {
  if (!reminder.apply_date) return false;
  if (reminder.last_notified_on === todayStr) return false;
  const diff = diffDays(todayStr, reminder.apply_date);
  return reminder.kind === 'settle' ? diff >= 0 && diff <= 2 : diff === 0 || diff === 1;
}

module.exports = async (req, res) => {
  const cronSecret = (process.env.CRON_SECRET || '').trim();
  if (!cronSecret) {
    return res.status(503).json({ configured: false, missing: ['CRON_SECRET'] });
  }
  if (req.headers.authorization !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  const vapid = {
    publicKey: (process.env.VAPID_PUBLIC_KEY || '').trim(),
    privateKey: (process.env.VAPID_PRIVATE_KEY || '').trim(),
    subject: (process.env.VAPID_SUBJECT || 'mailto:admin@nagildong.app').trim(),
  };
  const serviceKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();
  const missing = [];
  if (!vapid.publicKey) missing.push('VAPID_PUBLIC_KEY');
  if (!vapid.privateKey) missing.push('VAPID_PRIVATE_KEY');
  if (!serviceKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (missing.length) {
    return res.status(503).json({ configured: false, missing });
  }

  const rest = async (path, options = {}) => {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...options,
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!response.ok) {
      throw new Error(`Supabase REST ${response.status}: ${await response.text()}`);
    }
    return response.status === 204 ? null : response.json().catch(() => null);
  };

  try {
    const todayStr = kstTodayStr();
    const reminders = await rest(
      'support_push_reminders' +
        `?select=id,user_id,course_id,kind,course_title,region,apply_date,last_notified_on` +
        `&apply_date=gte.${todayStr}&apply_date=lte.${addDays(todayStr, 2)}`,
    );
    const due = (Array.isArray(reminders) ? reminders : []).filter((r) => isDue(r, todayStr));
    if (due.length === 0) {
      return res.status(200).json({ ok: true, today: todayStr, due: 0, sent: 0 });
    }

    const userIds = [...new Set(due.map((r) => r.user_id))];
    const subscriptions = await rest(
      `push_subscriptions?select=id,user_id,endpoint,p256dh,auth&user_id=in.(${userIds.join(',')})`,
    );
    const subsByUser = new Map();
    for (const sub of Array.isArray(subscriptions) ? subscriptions : []) {
      const list = subsByUser.get(sub.user_id) || [];
      list.push(sub);
      subsByUser.set(sub.user_id, list);
    }

    let sent = 0;
    let failed = 0;
    let removedSubscriptions = 0;
    let marked = 0;

    for (const reminder of due) {
      const subs = subsByUser.get(reminder.user_id) || [];
      // 구독이 없으면 표시하지 않는다. 기기 알림이 대신 띄울 수 있고,
      // 구간이 남아 있으면 다음 날 크론이 다시 시도한다.
      if (subs.length === 0) continue;

      const payload = {
        title: reminder.kind === 'settle' ? '반값여행 정산 알림' : '반값여행 신청 알림',
        body:
          reminder.kind === 'settle'
            ? `${reminder.region} 반값여행 정산 마감일이 ${reminder.apply_date}예요. 정산 신청을 확인하세요.`
            : `${reminder.region} ${reminder.course_title} 신청일이 ${reminder.apply_date}예요. 사전신청을 확인하세요.`,
        // 기기 알림(supportNotificationTag)과 같은 태그라 겹치면 교체된다.
        tag: `nagildong-support-${reminder.kind}-${reminder.course_id}-${reminder.apply_date}`,
        url: `/live?mode=pocket&courseId=${encodeURIComponent(reminder.course_id)}`,
      };

      let delivered = 0;
      for (const sub of subs) {
        try {
          const result = await sendWebPush(sub, payload, vapid);
          if (result.ok) {
            delivered += 1;
            sent += 1;
          } else {
            failed += 1;
            if (result.gone) {
              await rest(`push_subscriptions?id=eq.${sub.id}`, { method: 'DELETE' }).catch(() => {});
              removedSubscriptions += 1;
            }
          }
        } catch {
          failed += 1;
        }
      }

      if (delivered > 0) {
        await rest(`support_push_reminders?id=eq.${reminder.id}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({
            last_notified_on: todayStr,
            updated_at: new Date().toISOString(),
          }),
        });
        marked += 1;
      }
    }

    return res.status(200).json({
      ok: true,
      today: todayStr,
      due: due.length,
      sent,
      failed,
      marked,
      removedSubscriptions,
    });
  } catch (error) {
    return res.status(500).json({ error: String(error && error.message ? error.message : error) });
  }
};
