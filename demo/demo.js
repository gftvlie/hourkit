const form = document.querySelector('#brief')
const output = document.querySelector('#result')
const buttons = [...document.querySelectorAll('.tabs button')]
const save = document.querySelector('#save')
const examples = {
  guide: [
    'garden.example',
    '一米花园',
    '没有院子的种植新手',
    '在一平方米的阳台上，种出第一盆香草',
  ],
  local: [
    'bike.example',
    '街角车房',
    '通勤骑行者',
    '自行车送修前，先弄清保养项目与预约流程',
  ],
  tools: [
    'sound.example',
    '声场手册',
    '独立播客主播',
    '按录音、剪辑和发布步骤选择播客工具',
  ],
  studio: [
    'clay.example',
    '白泥工作室',
    '寻找手作器皿的店主',
    '从一组日用陶器开始，了解小批量定制',
  ],
}
let site
function show(i) {
  output.replaceChildren()
  const add = (tag, text) => {
    const el = document.createElement(tag)
    el.textContent = text
    output.append(el)
  }
  buttons.forEach((b, j) => b.setAttribute('aria-pressed', i === j))
  if (i === 0) {
    add('small', site.name + ' / ' + site.domain)
    add('h3', site.headline)
    add('p', site.intro)
    site.steps.forEach((step, k) => add('p', k + 1 + '. ' + step))
  } else if (i === 1) site.advice.forEach((text) => add('p', text))
  else site.plan.forEach((p) => add('p', '0' + p.day + '　' + p.title))
}
function generate() {
  try {
    site = HourKit.draft(Object.fromEntries(new FormData(form)))
    form.querySelector('small').textContent = ''
    save.disabled = false
    show(0)
  } catch (err) {
    form.querySelector('small').textContent = err.message
    save.disabled = true
  }
}
form.oninput = () => {
  save.disabled = true
  form.querySelector('small').textContent = '输入已更改，点击生成按钮更新草稿。'
}
form.elements.type.onchange = () => {
  const example = examples[form.elements.type.value]
  ;['domain', 'name', 'audience', 'idea'].forEach(
    (key, i) => (form.elements[key].value = example[i]),
  )
  generate()
}
form.onsubmit = (e) => {
  e.preventDefault()
  generate()
  if (!save.disabled && matchMedia('(max-width:740px)').matches)
    output.parentElement.scrollIntoView()
}
buttons.forEach((b, i) => (b.onclick = () => show(i)))
save.onclick = () => {
  const a = document.createElement('a')
  a.download = 'site.json'
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(site, null, 2)], { type: 'application/json' }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
generate()
