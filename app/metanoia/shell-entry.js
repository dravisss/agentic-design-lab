import './memory.js'
// Module scripts start after the shell and its record handlers are installed.
import * as storyMap from './vista.js'

init(storyMap).catch(error => {
  document.querySelector('main').textContent =
    'Não foi possível abrir o projeto. Verifique os serviços do Design Lab.'
  console.error(error)
})
