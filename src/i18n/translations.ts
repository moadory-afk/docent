import type { TranslationDict } from './types';
import common from './fragments/common';
import home from './fragments/home';
import explore from './fragments/explore';
import live from './fragments/live';
import notes from './fragments/notes';
import detail from './fragments/detail';
import context from './fragments/context';
import auth from './fragments/auth';
import support from './fragments/support';

// 화면별로 나눈 사전 조각을 하나로 합친다. 같은 원문이 여러 조각에 있으면
// 뒤 조각이 앞을 덮지만, 번역이 같아야 하므로 결과는 동일하다.
export const TRANSLATIONS: TranslationDict = {
  ...common,
  ...home,
  ...explore,
  ...live,
  ...notes,
  ...detail,
  ...context,
  ...auth,
  ...support,
};
