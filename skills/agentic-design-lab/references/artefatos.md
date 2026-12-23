# Rodadas e artefatos no Design Lab

Confirme origem, projeto e Interface em estudo. Use a sessão autorizada da própria instância. A Rodada guarda o gesto testado, a Story, as evidências, as origens e a referência à fonte revisada. Ligue a Rodada à Interface e à versão anterior, quando houver. Use a relação de versão vigente da Interface quando a pessoa tiver feito a escolha.

## HTML incorporado

- Prepare um HTML autocontido para a prévia. Incorpore localmente os recursos autorizados e use dados fictícios. Evite dependências de rede, de armazenamento do navegador e de serviços que só funcionem enquanto um servidor externo está ligado.
- Use `objetos aplicar` ou `adl_objects` com `op: aplicar`. Crie uma página sem source sob `investigacoes`, ligue-a à Story e à Rodada com `ligar` e inclua a ação `{"op":"html","id":"previa","block":"versao-1","title":"Testar retirada","html":"<button onclick='this.textContent=1'>Confirmar</button>"}`. O HTML deve ter até 500 KB. Cada versão usa um bloco novo. O conector calcula o identificador do anexo. Confira o recibo e releia a página.
- Reabra o incorporado e faça o gesto no iframe do Lab. Confira também **Baixar HTML**. Restrições de scripts, navegação e rede da prévia podem diferir da abertura isolada. Registre a execução que você verificou.

## Fonte editável e entrega

Mantenha a fonte da revisão em pasta de trabalho própria. Se o protótipo usar React ou outra stack, use o build autorizado do recorte e guarde a revisão da fonte junto à Rodada. Quando uma entrega incluir o pacote de fonte, registre seu vínculo na página de entrega e reproduza o teste a partir de uma cópia descompactada. O HTML baixável e a fonte editável são artefatos com usos diferentes.
