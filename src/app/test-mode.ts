/** The fake-dealer links page: always on in development, opt-in on a production build. */
export function testLinksEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_TEST_LINKS === "true";
}
