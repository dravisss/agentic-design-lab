// Validation preserves approved bytes. Edition selection is part of the release manifest.
export function distributable(name, data, blockedTokens = []) {
  if (!/\.(?:[cm]?js|tsx?|py|md|json|css|html|command|txt|svg|sh)$/.test(name)) return data
  const content = data.toString('utf8')
  if (/\/Users\/[^/\s]+\//.test(content) ||
      /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/.test(content) ||
      blockedTokens.some(token => content.toLowerCase().includes(token))) {
    throw Error('Confira o conteúdo selecionado para ' + name)
  }
  return data
}
