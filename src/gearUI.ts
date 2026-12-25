import { drawWorm } from './worm.ts'
import './gear.css'
import {
  type Item,
  type Wallet,
  slots,
  colors,
  rarities,
  cost,
  enhance,
  dismantle,
  protect,
  reroll,
  rerollCost,
  labels,
  sets,
  equip,
  stats,
  equipped,
  bonuses,
  format,
  value,
  rating,
  uniqueText,
} from './gear.ts'

const paths = [
  'M12 2 20.7 7v10L12 22 3.3 17V7Z M12 2v5l-4.3 2.5L3.3 7 M20.7 7l-4.4 2.5v5L21 17 M12 22v-5l-4.3-2.5V9.5 M12 7l4.3 2.5 M12 17l4.3-2.5 M7.7 14.5 3.3 17',
  'M3 6h18v12H3z M6 6l4-3h4l4 3 M6 18l4 3h4l4-3 M7 10v4m5-4v4m5-4v4',
  'M7 3h10v4l3 2v10H4V9l3-2z M2 11v6 M22 11v6 M7 12h10 M10 15h4',
  'M13 2 5 14h6l-1 8 9-13h-7z',
  'M12 2 3 6v6q0 5 9 10 9-5 9-10V6Z M12 6v11 M7 9l5-3 5 3',
  'M19 11a7 7 0 1 1-7-7 M22 11a10 10 0 1 1-10-10 M12 11l8-8 M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4',
  'M12 3 2 8l10 5 10-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  'M6 3h12l5 8-11 11L1 11Z M6 3l6 19 6-19 M1 11h22',
]
function icon(i: number) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    paths[i] +
    '"/></svg>'
  )
}
function options(names: string[], value: number) {
  return names.map((s, i) => `<option value="${i}" ${value === i ? 'selected' : ''}>${s}</option>`).join('')
}
function summary(data: Record<string, number>) {
  return Object.entries(data)
    .filter(([k, v]) => v && k in labels)
    .map(([k, v]) => format(k, v) + ' ' + labels[k as keyof typeof labels])
    .join(' · ')
}
export function showGear(
  host: HTMLElement,
  wallet: Wallet & { rig?: number },
  persist: () => void,
  exit: () => void,
) {
  const g = wallet.gear
  if (g.salvage) {
    wallet.salvage += g.salvage
    g.salvage = 0
    persist()
  }
  const root = document.createElement('section')
  root.className = 'rack'
  host.replaceChildren(root)
  let sheet = '',
    filters = false
  let selected = g.inventory.at(-1),
    slot = 0,
    quality = 0,
    sort = 0,
    mode = 0,
    slotProfile = 0,
    message = '',
    confirm = ''
  const select = (k: string, title: string, list: string[], v: number) =>
    `<select data-pref="${k}" aria-label="${title}">${options(list, v)}</select>`
  const button = (id: string, label: string, disabled = false, style = '') =>
    `<button data-gear="${id}" class="${style}" ${disabled ? 'disabled' : ''}>${label}</button>`
  function visible() {
    return g.inventory
      .filter(
        (i) =>
          (!slot || i.slot === slot - 1) &&
          (!quality || i.rarity === quality - 1) &&
          (mode === 0 ||
            (mode === 1 && i.favorite) ||
            (mode === 2 && i.locked) ||
            (mode === 3 && g.equipped.includes(i.id)) ||
            (mode === 4 && !protect(g, i))),
      )
      .sort((a, b) => [b.id - a.id, rating(b) - rating(a), b.rarity - a.rarity, b.level - a.level][sort])
  }
  function detail(i: Item) {
    const worn = g.equipped[i.slot] === i.id,
      other = g.inventory.find((j) => j.id === g.equipped[i.slot])
    const set = sets[i.set]
    const count = equipped(g).filter((j) => j.set === i.set).length
    const after = worn ? count : count + (other?.set === i.set ? 0 : 1)
    const compared = bonuses({ ...g, equipped: g.equipped.map((id, n) => (n === i.slot ? i.id : id)) })
    const current = bonuses(g)
    const deltas = Object.entries(compared).filter(([k, n]) => Math.abs(n - current[k]) > 0.0001)
    return `<div class="rack-info" style="--metal:${colors[i.rarity]}">
     <div class="rack-name">${icon(i.slot)}<div><small>${rarities[i.rarity]} · LV ${i.level} · ${slots[i.slot]}</small><h3>${i.name} +${i.enhance}</h3></div></div>
     ${i.unique >= 0 ? '<p class="rack-unique">' + uniqueText[i.unique] + '</p>' : ''}
     ${!worn ? `<div class="rack-effect">Equipped · ${other?.name ?? 'Empty'} · ${other ? rating(other) : 0} PWR<br>Selected · ${i.name} · ${rating(i)} PWR<p>${deltas.map(([k, n]) => `<span class="${n > current[k] ? 'on' : 'off'}">${k in labels ? summary({ [k]: n - current[k] }) : (n > current[k] ? '+' : '−') + k}</span>`).join(' · ') || 'No change'}</p></div>` : ''}
     <div class="rack-tools">${button('wear', worn ? 'Remove' : 'Equip', false, 'strong')}${button('fav', i.favorite ? '★ Saved' : '☆ Favorite')}${button('lock', i.locked ? 'Unlock' : 'Lock')}</div>
     <div class="rack-spec">${Object.entries(stats(i))
       .filter(([k]) => k in labels)
       .map(([k, v]) => {
         const idx = i.affixes.indexOf(k as Item['affixes'][number])
         return `<div><span>${labels[k as keyof typeof labels]}</span><b>${format(k, v)}</b>${idx >= 0 ? button('roll-' + idx, '↻ ' + rerollCost(i) + ' ◆', i.locked || wallet.gems < rerollCost(i)) : '<small>CORE</small>'}</div>`
       })
       .join('')}</div>
     ${i.affixes.length ? '<p>↻ Reroll a bonus using crystals.</p>' : ''}
     ${set ? `<div class="rack-effect"><b>${set.name} · ${after}/6 ${worn ? 'equipped' : 'if equipped'}</b>${[set.two, set.four, set.six].map((s, k) => `<p class="${after >= 2 * (k + 1) ? 'on' : ''}">${2 * (k + 1)} pc · ${summary(s)}</p>`).join('')}</div>` : ''}
     <div class="rack-tools">${button('upgrade', i.enhance === 10 ? 'Max rank' : '+5% · ' + cost(i) + ' salvage', i.locked || i.enhance === 10 || wallet.salvage < cost(i))}${button('scrap', 'Salvage +' + value(i), protect(g, i))}</div>
     ${protect(g, i) ? '<p>Equipped, saved, locked and loadout parts are protected from salvage.</p>' : ''}
    </div>`
  }
  function draw(reset = false) {
    const before = root.querySelector('.rack-store')?.scrollTop ?? 0
    const scroll = reset ? 0 : (root.querySelector('.rack-detail')?.scrollTop ?? 0)
    const list = visible()
    const worn = equipped(g)
    const power = worn.reduce((total, i) => total + rating(i), 0)
    const sockets = (indices: number[]) =>
      indices
        .map((n) => {
          const part = worn.find((i) => i.slot === n)
          return `<button data-gear="socket-${n}" class="${slot === n + 1 ? 'chosen' : ''}" style="--metal:${part ? colors[part.rarity] : '#8399a9'}" aria-label="${slots[n]}">${icon(n)}<small>${slots[n]}</small><b>${part ? 'Lv ' + part.level + (part.enhance ? ' +' + part.enhance : '') : 'Empty'}</b></button>`
        })
        .join('')
    const presets = `<div class="rack-presets">${select('profile', 'Loadout', ['Loadout A', 'Loadout B', 'Loadout C'], slotProfile)}${button('save', 'Save', !worn.length)}${button('apply', 'Load', !g.loadouts[slotProfile].length)}${button('clear', 'Clear', !g.loadouts[slotProfile].length)}</div>`
    const contents =
      sheet === 'Item' && selected
        ? detail(selected)
        : sheet === 'Loadouts'
          ? presets
          : sheet === 'Stats'
            ? `<p>${summary(bonuses(g)) || 'Fit a part to gain bonuses.'}</p>${worn
                .filter((i) => i.unique >= 0)
                .map((i) => '<p>' + uniqueText[i.unique] + '</p>')
                .join('')}`
            : sets
                .map((s, n) => {
                  const count = worn.filter((i) => i.set === n).length
                  return `<div class="rack-effect"><b>${s.name} · ${count}/6</b>${[s.two, s.four, s.six].map((v, i) => `<p class="${count >= 2 * (i + 1) ? 'on' : ''}">${2 * (i + 1)} pc · ${summary(v)}</p>`).join('')}</div>`
                })
                .join('')
    root.innerHTML = `
    <div class="rack-head">${button('exit', '‹ Back')}<h2>Equipment</h2><span>◆ ${wallet.gems}</span><b>⚙ ${wallet.salvage}</b></div>
    <div class="rack-body">
    <section class="fitting">
    <div class="socketBar">${sockets([0, 4, 1, 6])}</div>
    <div class="rigModel"><strong>${power} PWR</strong><canvas width="410" height="456"></canvas><small>${worn.length} / 8 FITTED</small></div>
    <div class="socketBar">${sockets([5, 2, 3, 7])}</div>
    <div class="rigTabs">${['Stats', 'Sets', 'Loadouts'].map((v) => button(v, v)).join('')}</div>
    </section>
    <section class="rack-store">
    <div class="bagTop"><strong>Bag · ${list.length}</strong>${slot ? button('all', slots[slot - 1] + ' ×') : ''}${button('filters', filters ? 'Done' : quality || mode ? 'Filtered' : 'Filter')}${select('sort', 'Sort', ['Newest', 'Power', 'Rarity', 'Level'], sort)}</div>
    ${
      filters
        ? `<div class="rack-filter">${select('slot', 'Slot', ['All slots', ...slots], slot)}${select('rarity', 'Rarity', ['All rarities', ...rarities], quality)}${select('mode', 'Status', ['All parts', 'Favorites', 'Locked', 'Equipped', 'Removable'], mode)}</div>
    <div class="rack-auto"><label>Auto-salvage new drops ${select('auto', 'Auto-salvage up to', ['Off', 'Common', '≤ Uncommon', '≤ Rare'], g.auto + 1)}</label><p>Set pieces and unique parts are always kept.</p></div>`
        : ''
    }
    <div class="bagGrid">${list
      .map((i) => {
        const other = worn.find((o) => o.slot === i.slot)
        return `<button data-gear="item-${i.id}" aria-label="${i.name}, ${rarities[i.rarity]}, level ${i.level}" style="--metal:${colors[i.rarity]}">${icon(i.slot)}<em>${i.favorite ? '★' : i.locked ? '▣' : ''}${i.enhance ? '+' + i.enhance : ''}</em><b>${other === i ? '✓' : !other || rating(i) > rating(other) ? '▲' : ''}</b><small>Lv ${i.level}</small></button>`
      })
      .join('')}${'<i></i>'.repeat(Math.max(0, 18 - list.length))}</div>
    ${!list.length ? '<p>' + (g.inventory.length ? 'No matching parts. Try a different filter.' : 'Find equipment underground. Deeper drops have higher levels.') + '</p>' : ''}</section></div>
    ${sheet ? `<div class="sheetShade"><section role="dialog" aria-modal="true" aria-label="${sheet}" class="rack-detail"><div class="sheetTop"><h3>${sheet}</h3>${button('close', 'Close ×')}</div>${contents}</section></div>` : ''}
    ${message ? `<div class="rack-toast" role="status">${message}</div>` : ''}
    ${confirm ? `<div class="rack-modal"><article><h3>${confirm === 'scrap' ? 'Dismantle ' + selected?.name + '?' : confirm === 'save' ? 'Replace this loadout?' : 'Clear this loadout?'}</h3><p>${confirm === 'scrap' ? 'This permanently removes the part.' : 'The parts stay in your inventory.'}</p><div class="rack-tools">${button('cancel', 'Cancel')}${button('confirm', 'Confirm', false, 'strong')}</div></article></div>` : ''}`
    root.querySelector('.rack-store')!.scrollTop = before
    const panel = root.querySelector('.rack-detail')
    if (panel) panel.scrollTop = scroll
    const ctx = root.querySelector('canvas')!.getContext('2d')!
    ctx.translate(205, 228)
    ctx.scale(2.6, 2.6)
    const points = Array.from({ length: 13 }, (_, i) => ({
      x: 31 * Math.cos(0.42 * i + 0.4),
      y: -57 + i * 9.5,
    }))
    const finishes: string[] = []
    for (const i of worn) finishes[i.slot] = colors[i.rarity]
    drawWorm(ctx, points, 0, false, false, 1, '', wallet.rig, finishes, undefined, true)
    for (const i of worn) {
      const p = points[[0, 4, 12, 8, 6, 2, 9, 10][i.slot]]
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.scale(0.34, 0.34)
      ctx.translate(-12, -12)
      ctx.strokeStyle = '#101524'
      ctx.lineWidth = 7
      const mark = new Path2D(paths[i.slot])
      ctx.stroke(mark)
      ctx.strokeStyle = colors[i.rarity]
      ctx.lineWidth = 3
      ctx.stroke(mark)
      ctx.restore()
    }
  }
  root.onchange = (e) => {
    const el = e.target as HTMLSelectElement,
      n = Number(el.value)
    switch (el.dataset.pref) {
      case 'profile':
        slotProfile = n
        break
      case 'slot':
        slot = n
        break
      case 'rarity':
        quality = n
        break
      case 'sort':
        sort = n
        break
      case 'mode':
        mode = n
        break
      case 'auto':
        g.auto = n - 1
        persist()
    }
    message = ''
    draw(true)
  }
  root.onclick = (e) => {
    e.stopPropagation()
    const action = (e.target as Element).closest('button')?.dataset.gear
    if (!action) return
    if (action === 'exit') {
      exit()
      return
    }
    const ok = action === 'confirm',
      cmd = ok ? confirm : action,
      n = +cmd.split('-')[1]
    confirm = ''
    message = ''
    if (cmd === 'filters') filters = !filters
    if (cmd === 'all') slot = mode = quality = 0
    if (cmd === 'close') sheet = ''
    if (['Stats', 'Sets', 'Loadouts'].includes(cmd)) sheet = cmd
    if (cmd.startsWith('socket-')) {
      filters = false
      slot = n + 1
      mode = quality = 0
      selected = g.inventory.find((i) => i.id === g.equipped[n])
      sheet = ''
    } else if (cmd.startsWith('item-')) {
      selected = g.inventory.find((i) => i.id === n)
      sheet = 'Item'
    } else if (cmd === 'save') {
      if (!ok && g.loadouts[slotProfile].length) confirm = cmd
      else {
        g.loadouts[slotProfile] = g.equipped.slice()
        message = 'Loadout saved'
      }
    } else if (cmd === 'apply') {
      g.equipped = g.loadouts[slotProfile].slice()
      message = 'Loadout fitted'
    } else if (cmd === 'clear') {
      if (ok) g.loadouts[slotProfile] = []
      else confirm = cmd
    } else if (selected) {
      if (cmd === 'wear') {
        equip(g, selected)
        sheet = ''
      }
      if (cmd === 'lock') selected.locked = !selected.locked
      if (cmd === 'fav') selected.favorite = !selected.favorite
      if (cmd === 'upgrade' && enhance(wallet, selected)) message = 'Enhanced to +' + selected.enhance
      if (cmd.startsWith('roll-') && reroll(wallet, selected, n, Math.random)) message = 'Bonus rerolled'
      if (cmd === 'scrap') {
        if (!ok) confirm = cmd
        else if (dismantle(wallet, selected)) {
          message = 'Recovered ' + value(selected) + ' salvage'
          sheet = ''
          selected = undefined
        }
      }
    }
    persist()
    draw(cmd.startsWith('socket-') || cmd.startsWith('item-') || cmd === 'scrap')
    if (cmd.startsWith('socket-')) root.querySelector('.rack-store')!.scrollTop = 0
  }
  draw()
}
