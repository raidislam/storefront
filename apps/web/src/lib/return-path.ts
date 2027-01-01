// Pages an alert can link to. Anything else, including other sites, is ignored.
const returnable = /^\/dashboard\/logs(\/[\w-]+)?$/;

export function loginPath(from: string) {
  return returnable.test(from) ? `/login?next=${encodeURIComponent(from)}` : "/login";
}

export function afterLoginPath(search: string) {
  const next = new URLSearchParams(search).get("next");
  return next && returnable.test(next) ? next : "/";
}
