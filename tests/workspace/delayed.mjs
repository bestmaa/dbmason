// Keep interception active until the delayed route settles. Later reads go to the server.
export async function delayedRead(page, match, start, replace, json) {
  const { promise: intercepted, resolve: accept } = Promise.withResolvers()
  let first = true
  const hold = (route) => {
    if (!first) return route.continue()
    first = false
    accept(route)
  }
  await page.route(match, hold)
  try {
    const [route] = await Promise.all([intercepted, page.waitForRequest(match), start()])
    const respond = async () => {
      await replace()
      await route.fulfill({ json })
    }
    await Promise.all([
      page.waitForEvent('requestfailed', (request) => request === route.request()),
      respond(),
    ])
  } finally {
    await page.unroute(match, hold)
  }
}
