export async function withTimeout<T>(
  promise: Promise<T>,
  ms = 45000,
  message = 'A operação excedeu o tempo limite'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(message)), ms)
    ),
  ])
}