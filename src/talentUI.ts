import './talents.css'
import {
  activeIds,
  budget,
  lockReason,
  newBuild,
  refundReason,
  spent,
  talentById,
  talents,
  trees,
  treeSpent,
  validateBuild,
} from './talents.ts'
import type { Build, Tree } from './talents.ts'

const paths: Record<string, string> = {
  back: 'M21 12H3M11 4L3 12L11 20',
  plus: 'M4 12H20M12 4V20',
  minus: 'M4 12H20',
  reset: 'M4 11A8 8 0 1 1 6 18M3 4V11H10',
  lock: 'M5 10H19V21H5ZM8 10V7A4 4 0 1 1 16 7V10M12 15V17',
  D: 'M4 2L8 4L21 18L18 21L4 8ZM16 12L21 7L22 2L17 4L12 8M9 15L4 21L2 19L7 13M4 12L12 20M12 19L20 12',
  E: 'M14 4A6 6 0 0 0 8 12L2 18L6 22L12 16A6 6 0 0 0 20 9L16 13L11 8L15 4ZM6 18L6.1 18',
  X: 'M2 9L7 3H17L22 9L12 21ZM2 9H22M12 21L8 9L12 3L16 9Z',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM9 12A3 3 0 1 0 15 12A3 3 0 1 0 9 12',
  impact: 'M2 15L9 8L15 14L8 21ZM12 5L15 2L22 9L19 12ZM4 5L7 6M18 17L21 19',
  fire: 'M12 2Q23 11 19 18Q12 25 5 18Q2 14 7 8L9 12Q13 10 12 2ZM12 14Q6 21 12 21Q18 20 12 14',
  jaw: 'M3 8L5 4H21L17 10L14 6L10 10L8 6L6 12L8 18L10 14L14 18L17 14L21 20H5L3 16Z',
  burst: 'M12 2L14 8L21 5L17 11L23 14L16 15L17 22L12 17L6 22L8 15L1 14L7 11L4 5L10 8Z',
  fast: 'M3 19L12 12L21 19M3 11L12 4L21 11',
  landing: 'M12 2V15M5 8L12 15L19 8M3 17L8 20H16L21 17',
  shards: 'M3 4L10 8L7 13ZM15 3L21 5L13 13ZM10 17L20 14L18 21Z',
  crown: 'M3 6L8 11L12 4L16 11L21 6L19 17H5ZM6 20H18',
  skull: 'M7 16Q2 15 3 10A9 8 0 0 1 21 10Q22 15 17 16V21H7ZM7 10L10 12L7 13ZM17 10L14 12L17 13ZM12 18V21',
  ram: 'M3 6L9 12L3 18M11 4L19 12L11 20M21 4V20',
  grow: 'M3 9V3H9M3 3L9 9M15 15L21 21M15 21H21V15M15 9L21 3M15 3H21V9M9 15L3 21M9 21H3V15',
  fort: 'M4 21V12L2 9V4H6V7H10V4H14V7H18V4H22V9L20 12V21H15V16H9V21Z',
  chain: 'M7 10L4 13A5 5 0 0 0 11 20L14 17M10 7L13 4A5 5 0 0 1 20 11L17 14M8 16L16 8',
  loop: 'M12 12C25 -5 25 29 12 12C-1 -5 -1 29 12 12Z',
  bomb: 'M10 6A8 8 0 1 0 18 14L17 10L20 7L13 2ZM18 4L21 2M6 14Q6 11 9 10',
  world: 'M2 12A10 10 0 1 0 22 12A10 10 0 1 0 2 12ZM4 7H20M4 17H20M12 2Q3 12 12 22Q21 12 12 2Z',
  bolt: 'M14 2L4 14H11L10 22L20 10H13Z',
  shield: 'M12 2L21 6V12Q21 17 12 22Q3 17 3 12V6ZM8 11L11 14L16 9',
  cell: 'M5 5H19V22H5ZM10 2H14M8 17H16M8 13H16M8 9H16',
  repair: 'M8 3H16V8H21V16H16V21H8V16H3V8H8Z',
  magnet: 'M3 3H9V14A3 3 0 0 0 15 14V3H21V14A9 8 0 0 1 3 14ZM3 8H9M15 8H21',
  clock: 'M12 3A9 9 0 1 1 11.9 3M12 7V12L17 14',
  snow: 'M12 2V22M3 7L21 17M3 17L21 7M8 4L12 7L16 4M8 20L12 17L16 20',
  drone: 'M7 10H17V16H7ZM10 16L8 20M14 16L16 20M7 13H5V6M17 13H19V6M2 6H8M16 6H22M12 13H12.2',
  wave: 'M2 12H6L10 3L14 21L18 12H22',
  target: 'M4 12A8 8 0 1 0 20 12A8 8 0 1 0 4 12ZM12 1V7M12 17V23M1 12H7M17 12H23M12 12H12.1',
  chest: 'M3 10V7Q3 4 6 4H18Q21 4 21 7V20H3ZM3 10H21M9 10V14H15V10M6 5V20M18 5V20',
  drill: 'M3 3L16 5L21 10L12 21L6 16ZM6 7L16 17M8 4L19 14',
  rock: 'M3 17L9 6L12 11L16 4L22 17ZM4 21H20',
  down: 'M3 5L12 12L21 5M3 13L12 20L21 13',
}
const icons: Record<Tree, string[]> = {
  D: 'eye impact fire jaw drill burst fast landing shards crown skull ram grow fort chain loop bomb world'.split(
    ' ',
  ),
  E: 'fire shield bolt loop fort fast cell repair down magnet shield clock snow wave drone snow E loop'.split(
    ' ',
  ),
  X: 'rock down eye drill cell X target fast shards bomb fire chest wave landing crown bolt X world'.split(
    ' ',
  ),
}
function svg(key: string) {
  const d = paths[key] || paths[icons[key[0] as Tree]?.[Number(key.slice(1)) - 1]] || paths.wave
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
}
const slotName = (id: string) => talentById[id]?.name || (id === 'pulse' ? 'Pulse' : 'Empty')
export function showTalents(
  host: HTMLElement,
  level: number,
  builds: Build[],
  active: number,
  commit: (builds: Build[], active: number) => void,
  exit: () => void,
): void {
  let profiles = [0, 1, 2].map((i) => validateBuild(builds[i], level))
  let profile = profiles[active] ? active : 0
  let draft = validateBuild(profiles[profile], level)
  let selected = 'D1',
    dialog: 'reset' | 'exit' | 'switch' | 'skills' | '' = '',
    target = 0,
    slot = 0
  const root = document.createElement('main')
  root.className = 'tl'
  host.replaceChildren(root)
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(profiles[profile])
  const finish = () => {
    root.remove()
    window.removeEventListener('keydown', key, true)
    exit()
  }
  function save() {
    profiles = profiles.map((b, i) => validateBuild(i === profile ? draft : b, level))
    draft = validateBuild(profiles[profile], level)
    commit(profiles, profile)
  }
  function switchTo(i: number) {
    profile = i
    draft = validateBuild(profiles[i], level)
    commit(profiles, profile)
  }
  function showDialog() {
    if (!dialog) return ''
    const skills = dialog === 'skills',
      reset = dialog === 'reset'
    const title = skills ? `Skill slot ${slot + 1}` : reset ? 'Reset this build?' : 'Unsaved changes'
    const options = skills
      ? ['pulse', ...activeIds, '']
          .map((id) => {
            const locked = id && id !== 'pulse' && !draft.ranks[id]
            return `<button data-equip="${id}" ${locked ? 'disabled' : ''}>${id ? svg(id) : svg('minus')}${slotName(id)}<small>${locked ? 'Locked' : id && draft.slots.includes(id) ? 'Slot ' + (draft.slots.indexOf(id) + 1) : ''}</small></button>`
          })
          .join('')
      : `<p>${reset ? 'Refund every point in this configuration for free. Save to keep the reset.' : 'Save changes to configuration ' + (profile + 1) + ' before leaving?'}</p>
  <button data-do="confirm" class="tlGold">${reset ? 'Reset for free' : 'Save'}</button>
  ${reset ? '' : '<button data-do="discard">Discard</button>'}`
    return `<div class="tlShade"><section role="dialog" aria-modal="true" aria-label="${title}"><h2>${title}</h2>${options}<button data-do="close">Cancel</button></section></div>`
  }
  function render(rewind = false) {
    const tree = talentById[selected].tree,
      current = talentById[selected],
      rank = draft.ranks[selected] || 0
    const remain = budget(level) - spent(draft),
      lock = lockReason(draft, current),
      block = refundReason(draft, selected)
    const scroll = rewind ? 0 : root.querySelector('.tlMap')?.scrollTop || 0
    const activeSkill = activeIds.includes(selected)
    const nodes = talents.filter((t) => t.tree === tree)
    const tabs = (Object.keys(trees) as Tree[])
      .map(
        (k) =>
          `<button data-tree="${k}" data-theme="${k}" aria-pressed="${tree === k}">${svg(k)}${trees[k]} <em>${treeSpent(draft, k)}</em></button>`,
      )
      .join('')
    const cells = nodes
      .map((t) => {
        const n = draft.ranks[t.id] || 0,
          locked = !!lockReason(draft, t)
        return `<button class="tlNode ${locked ? 'tlLocked' : n === t.max ? 'tlMax' : n ? 'tlOwned' : ''}" style="grid-area:${t.row + 1}/${t.col + 2}" aria-label="${t.name} ${n} of ${t.max}" data-node="${t.id}" aria-pressed="${t.id === selected}">
   <span>${svg(t.id)}${locked ? '<i>' + svg('lock') + '</i>' : ''}</span><b>${n}/${t.max}</b></button>`
      })
      .join('')
    const lines = nodes
      .filter((t) => t.requires)
      .map((t) => {
        const p = talentById[t.requires!],
          x = p.col * 100 + 50,
          y = p.row * 100 + 50,
          a = t.col * 100 + 50,
          b = t.row * 100 + 50
        const middle = b - 50
        return `<path class="${draft.ranks[p.id] === p.max ? 'tlOn' : ''}" d="M${x} ${y}V${middle}H${a}V${b}" />`
      })
      .join('')
    const gates = [0, 5, 10, 15, 20, 25, 30]
      .map(
        (g, i) =>
          `<small style="grid-area:${i + 1}/1" class="${treeSpent(draft, tree, i) >= g ? 'tlOn' : ''}">${g}</small>`,
      )
      .join('')
    const slots = draft.slots
      .map(
        (id, i) =>
          `<button data-slot="${i}" aria-label="Skill slot ${i + 1}, ${slotName(id)}">${svg(id || 'plus')}${slotName(id)}</button>`,
      )
      .join('')
    const category =
      current.row === 6
        ? tree === 'E'
          ? 'Passive ultimate'
          : 'Ultimate'
        : activeSkill
          ? 'Active skill'
          : 'Passive'
    root.dataset.theme = tree
    root.innerHTML = `
   <header><button aria-label="Back" data-do="back">${svg('back')}</button><h2>Talents</h2>
   <div class="tlProfiles"><small>Build</small>${[0, 1, 2].map((i) => `<button data-profile="${i}" aria-label="Build ${i + 1}" aria-pressed="${profile === i}">${i + 1}</button>`).join('')}</div>
   <strong>${remain} <small>${remain === 1 ? 'point' : 'points'} left</small></strong></header>
   <div class="tlBody"><section class="tlTree"><nav>${tabs}</nav>
   <div class="tlMap"><div class="tlGrid"><svg aria-hidden="true" viewBox="0 0 400 700" preserveAspectRatio="none">${lines}</svg>${gates}${cells}</div></div></section>
   <aside>
    <div class="tlTitle">${svg(selected)}<div><small>${category} · Rank ${rank}/${current.max}</small><h3>${current.name}</h3></div></div>
    <div class="tlDesc">${lock || block ? `<p class="tlWarn">${lock || block}</p>` : ''}${rank ? `<p><b>Current</b> ${current.describe(rank)}</p>` : ''}
    ${rank < current.max ? `<p><b>Rank ${rank + 1}</b> ${current.describe(rank + 1)}</p>` : ''}
    </div>
    <div class="tlRank"><button data-do="minus" aria-label="Refund rank" ${!rank || block ? 'disabled' : ''}>${svg('minus')}</button>
    <button data-do="plus" class="tlGold" ${lock || !remain || rank === current.max ? 'disabled' : ''}>${rank === current.max ? 'Max rank' : lock ? 'Locked' : remain ? 'Add rank +' : 'No points'}</button></div>
    <div class="tlSlots">${slots}</div>
   </aside></div>
   <footer><button data-do="reset">${svg('reset')}Free reset</button><small>Level ${level} · ${spent(draft)}/${budget(level)} spent</small>
   <button class="tlGold" data-do="save" ${dirty() ? '' : 'disabled'}>${dirty() ? 'Save build' : 'Saved'}</button></footer>
   ${showDialog()}`
    root.querySelector('.tlMap')!.scrollTop = scroll
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopImmediatePropagation()
      if (dialog) dialog = ''
      else if (dirty()) dialog = 'exit'
      else return finish()
      render()
    }
  }
  window.addEventListener('keydown', key, true)
  root.onclick = (e) => {
    const button = (e.target as Element).closest('button')
    if (!button || button.disabled || (dialog && !button.closest('.tlShade'))) return
    e.stopPropagation()
    const data = button.dataset,
      action = data.do
    if (data.tree) {
      selected = data.tree + '1'
      render(true)
      return
    }
    if (data.node) selected = data.node
    if (data.profile !== undefined && +data.profile !== profile) {
      target = +data.profile
      if (dirty()) dialog = 'switch'
      else switchTo(target)
    }
    if (action === 'back') {
      if (!dirty()) return finish()
      dialog = 'exit'
    }
    if (action === 'save') save()
    if (action === 'minus' || action === 'plus') {
      const n = (draft.ranks[selected] || 0) + (action === 'plus' ? 1 : -1)
      draft.ranks[selected] = n
      if (action === 'plus' && n === 1 && activeIds.includes(selected) && draft.slots.includes(''))
        draft.slots[draft.slots.indexOf('')] = selected
      draft = validateBuild(draft, level)
    }
    if (action === 'reset') dialog = 'reset'
    if (data.slot !== undefined) {
      dialog = 'skills'
      slot = +data.slot
    }
    if (data.equip !== undefined) {
      if (data.equip && draft.slots[1 - slot] === data.equip) draft.slots[1 - slot] = draft.slots[slot]
      draft.slots[slot] = data.equip
      draft = validateBuild(draft, level)
      dialog = ''
    }
    if (action === 'confirm' || action === 'discard') {
      if (dialog === 'reset') draft = newBuild()
      else {
        if (action === 'confirm') save()
        if (dialog === 'exit') return finish()
        switchTo(target)
      }
      dialog = ''
    }
    if (action === 'close') dialog = ''
    render()
  }
  render()
}
