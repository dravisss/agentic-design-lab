import { createHmac, randomBytes } from 'node:crypto'
import { Agent, request } from 'node:http'

// Resolve only IPv4 loopback. No DNS, redirects or proxy. Verify the listener
// before sending credentials and reuse only the same authenticated connection.
export async function managerFetch(config, path, options) {
  const agent = new Agent({ keepAlive: true, maxSockets: 1 })
  const send = (path, options) =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          hostname: '127.0.0.1',
          port: config.port,
          path,
          agent,
          method: options.method,
          headers: options.headers,
          signal: options.signal,
        },
        async (res) => {
          try {
            const chunks = []
            let size = 0
            for await (const chunk of res) {
              size += chunk.length
              if (size > (options.maxBytes ?? Infinity))
                throw Error('Resposta do Manager acima do limite.')
              chunks.push(chunk)
            }
            const headers = new Headers()
            for (let i = 0; i < res.rawHeaders.length; i += 2)
              headers.append(res.rawHeaders[i], res.rawHeaders[i + 1])
            resolve(
              new Response(chunks.length ? Buffer.concat(chunks) : null, {
                status: res.statusCode,
                headers,
              }),
            )
          } catch (error) {
            reject(error)
          }
        },
      )
      req.on('error', reject)
      req.end(options.body)
    })
  try {
    const nonce = randomBytes(16).toString('hex')
    const challenge = await send('/__adl/challenge', {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
      maxBytes: 4096,
      headers: { 'X-ADL-Challenge': nonce },
    })
    const data = await challenge.json().catch(() => null)
    const expected = createHmac('sha256', config.token)
      .update(nonce)
      .digest('hex')
    if (!challenge.ok || data?.proof !== expected)
      throw Error(
        'A porta não confirmou a identidade do ADL Manager. Confira adl manager status.',
      )
    agent.createConnection = (_, done) => {
      done(Error('A conexão verificada com o Manager foi encerrada.'))
    }
    return await send(path, options)
  } catch (error) {
    if (error.code === 'ECONNREFUSED')
      throw Object.assign(
        Error(
          'ADL Manager indisponível. Execute adl manager iniciar neste ADL_HOME.',
          { cause: error },
        ),
        { code: error.code },
      )
    throw error
  } finally {
    agent.destroy()
  }
}
