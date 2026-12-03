import "server-only";
import { cookies, headers } from "next/headers";
import { DEFAULT_LANG, LANG_COOKIE, isLang, langFromAcceptLanguage, type Lang } from "./config";
import { translate, type Vars } from "./translate";

/** The visitor's language on the server: the cookie, else the browser's language. */
export async function getLang(): Promise<Lang> {
  try {
    const c = (await cookies()).get(LANG_COOKIE)?.value;
    if (isLang(c)) return c;
    return langFromAcceptLanguage((await headers()).get("accept-language"));
  } catch {
    return DEFAULT_LANG;
  }
}

/** Server components: const t = await getT(); t("Sign in") */
export async function getT() {
  const lang = await getLang();
  return Object.assign((text: string, vars?: Vars) => translate(lang, text, vars), { lang });
}
