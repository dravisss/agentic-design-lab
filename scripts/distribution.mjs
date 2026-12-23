export function distributable(name,data){if(/\/Users\/[^/\s]+\//.test(data.toString('utf8')))throw Error('Caminho local em '+name);return data}
