export function createDeferred<TValue>() {
  let resolve: (value: TValue) => void = () => {}
  const promise = new Promise<TValue>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}
