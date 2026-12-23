// A remote caller only has a scoped bearer, never a local ADL session cookie.
export function equipeOrigin(value) {
  const url = new URL(value)
  if (
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' && url.hostname === '127.0.0.1')
    )
  ) {
    throw Error('Informe a origem HTTPS da equipe ou HTTP em 127.0.0.1.')
  }
  return url.origin
}

export async function equipeRequest(origin, token, path, body) {
  if (!/^\/api\/[a-z]+$/.test(path) || !/^[A-Za-z0-9_-]{43}$/.test(token || ''))
    throw Error('Confira a operação e a credencial do convite.')
  const res = await fetch(equipeOrigin(origin) + path, {
    redirect: 'error',
    signal: AbortSignal.timeout(45000),
    headers: {
      Authorization: 'Bearer ' + token,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data)
    throw Object.assign(Error(data?.error || 'Resposta inválida da equipe.'), {
      status: res.status,
      data,
    })
  return data
}
