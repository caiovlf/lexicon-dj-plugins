// Ação do Lexicon DJ. Só a seleção participa dos grupos.
_helpers.Log('Início — playlists por mês e gênero (v2)')
const folderName = 'Year-Month Added + Genre'
const selected = _vars.tracksSelected
const categories = _vars.customTagCategories || _vars.customTagsCategories
if (!selected || !categories || !_vars.customTags || !_vars.playlistsAll) {
  throw new Error('Confira as permissões de leitura de faixas, tags e playlists.')
}

function cleanName(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
}

// Cada posição reúne a mesma tonalidade em Camelot, Open Key e notação musical.
const aliases = [
  '1A 6m G#m Abm',  '1B 6d B Cb',
  '2A 7m D#m Ebm',  '2B 7d F# Gb',
  '3A 8m Bbm A#m',  '3B 8d Db C#',
  '4A 9m Fm E#m',   '4B 9d Ab G#',
  '5A 10m Cm B#m',  '5B 10d Eb D#',
  '6A 11m Gm',      '6B 11d Bb A#',
  '7A 12m Dm',      '7B 12d F E#',
  '8A 1m Am',       '8B 1d C B#',
  '9A 2m Em Fbm',   '9B 2d G',
  '10A 3m Bm Cbm',  '10B 3d D',
  '11A 4m F#m Gbm', '11B 4d A',
  '12A 5m C#m Dbm', '12B 5d E Fb'
]
const keyOrder = {}
for (let i = 0; i < aliases.length; i++) {
  for (const code of aliases[i].split(' ')) {
    keyOrder[code.toLowerCase()] = i
  }
}

const order = {}
const unknown = { key: aliases.length, energy: 11 }
function readOrder(track) {
  const code = cleanName(track.key).toLowerCase().replace(/\s/g, '').replace(/^0+/, '')
    .replace(/♯/g, '#').replace(/♭/g, 'b').replace(/minor$|min$/, 'm').replace(/major$|maj$/, '')
  const rank = Object.hasOwn(keyOrder, code) ? keyOrder[code] : unknown.key
  // Energy igual a zero é um valor real. Campos vazios ficam no fim da tonalidade.
  const energy = typeof track.energy === 'string' ? track.energy.trim() : track.energy
  const valid = typeof energy === 'number' || (typeof energy === 'string' && energy !== '')
  const level = valid && Number(energy) >= 0 && Number(energy) <= 10 ? Number(energy) : unknown.energy
  order[track.id] = { key: rank, energy: level }
}

function compareTracks(a, b) {
  const left = order[a] || unknown
  const right = order[b] || unknown
  return left.key - right.key || left.energy - right.energy
}

const categoryIds = categories.filter(c => c.label === 'Year-Month Added').map(c => c.id)
const monthByTag = {}
for (const tag of _vars.customTags) {
  const label = cleanName(tag.label)
  if (categoryIds.includes(tag.categoryId) && /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(label)) {
    monthByTag[tag.id] = label
  }
}

// Cada grupo nasce com uma faixa. Nunca cruzamos a lista de meses com a de gêneros.
const groups = {}
let missingGenre = 0
let missingMonth = 0
let missingId = 0
for (const track of selected) {
  const genre = cleanName(track.genre)
  if (track.id != null) {
    readOrder(track)
  }
  if (track.id == null) {
    missingId += 1
  } else if (!genre) {
    missingGenre += 1
  } else {
    let matched = false
    const tags = Array.isArray(track.tags) ? track.tags : []
    for (const tagId of tags) {
      const month = monthByTag[tagId]
      if (month) {
        matched = true
        const name = month + ' - ' + genre
        const key = name.toLowerCase()
        if (!groups[key]) {
          groups[key] = { name: name, ids: [], seen: {} }
        }
        const group = groups[key]
        if (!group.seen[track.id]) {
          group.seen[track.id] = true
          group.ids.push(track.id)
        }
      }
    }
    if (!matched) {
      missingMonth += 1
    }
  }
}

const keys = Object.keys(groups).sort()
_helpers.Log('Faixas selecionadas — ' + selected.length + '. Grupos encontrados — ' + keys.length)
let created = 0
let updated = 0
let added = 0
let conflicts = 0

if (keys.length > 0) {
  // A pasta raiz invisível do Lexicon pode estar presente em playlistsAll.
  const byId = {}
  for (const item of _vars.playlistsAll) {
    byId[item.id] = item
  }
  const roots = _vars.playlistsAll.filter(item => {
    const parent = byId[item.parentId]
    return cleanName(item.name).toLowerCase() === folderName.toLowerCase() &&
      String(item.folderType) !== '1' && (!parent || String(parent.folderType) === '1')
  })
  if (roots.length > 1 || (roots.length === 1 && String(roots[0].type) !== '1')) {
    throw new Error('Confira o nome "' + folderName + '" na raiz. Ele precisa identificar uma única pasta.')
  }

  let folder = roots[0]
  if (!folder) {
    _helpers.Log('Criando a pasta de destino')
    folder = await _library.playlist.create({ name: folderName, parentId: null, type: '1' })
    if (!folder || folder.id == null) {
      throw new Error('Não foi possível criar a pasta ' + folderName + '.')
    }
  }

  // Só reutilizamos itens diretamente dentro da pasta de destino.
  const existing = {}
  for (const item of _vars.playlistsAll) {
    if (item.parentId === folder.id) {
      const key = cleanName(item.name).toLowerCase()
      if (Object.hasOwn(groups, key)) {
        if (!existing[key]) {
          existing[key] = []
        }
        existing[key].push(item)
      }
    }
  }

  let processed = 0
  _helpers.Log('Preparando as playlists e ordenando por Key e Energy')
  for (const key of keys) {
    const group = groups[key]
    const matches = existing[key] || []
    if (matches.length === 0) {
      const sorted = group.ids.sort(compareTracks)
      // O Lexicon entrega o ID na criação. A lista editável fica em playlistsAll.
      const result = await _library.playlist.create({
        name: group.name,
        parentId: folder.id,
        type: '2'
      })
      if (!result || result.id == null) {
        throw new Error('Não foi possível criar a playlist ' + group.name + '.')
      }
      const playlist = _vars.playlistsAll.find(item => item.id === result.id)
      if (!playlist) {
        throw new Error('O Lexicon não disponibilizou a playlist ' + group.name + '. Execute novamente para completá-la.')
      }
      playlist.trackIds = sorted
      created += 1
      added += group.ids.length
    } else if (matches.length === 1 && String(matches[0].type) === '2') {
      const playlist = matches[0]
      const current = await playlist.getTrackIds()
      if (!Array.isArray(current)) {
        throw new Error('Não foi possível ler as faixas de ' + playlist.name + '.')
      }
      // Usa os IDs originais para não perder faixas sem metadados ou fora da seleção.
      if (current.some(id => !order[id])) {
        const earlier = await playlist.getTracks()
        for (const track of earlier) {
          if (track && !order[track.id]) {
            readOrder(track)
          }
        }
      }
      const present = {}
      for (const id of current) {
        present[id] = true
      }
      const additions = group.ids.filter(id => !present[id])
      const sorted = current.concat(additions).sort(compareTracks)
      if (additions.length > 0 || sorted.some((id, index) => id !== current[index])) {
        playlist.trackIds = sorted
        updated += 1
        added += additions.length
      }
    } else {
      conflicts += 1
      _helpers.Report('Nome duplicado ou ocupado por pasta ou Smartlist — ' + group.name)
    }
    processed += 1
    if (keys.length >= 10) {
      _ui.progress(processed / keys.length)
    }
  }
}

if (selected.length === 0) {
  _helpers.Report('Selecione as músicas e execute o plugin novamente.')
} else if (keys.length === 0) {
  _helpers.Report('Nenhuma playlist criada. Confira o campo Genre e as tags AAAA-MM na categoria Year-Month Added.')
} else {
  _helpers.Report('Pasta — ' + folderName)
  _helpers.Report('Playlists criadas — ' + created)
  _helpers.Report('Playlists atualizadas — ' + updated)
  _helpers.Report('Playlists já completas — ' + (keys.length - created - updated - conflicts))
  _helpers.Report('Inclusões de faixas nas playlists — ' + added)
}
if (missingGenre > 0) {
  _helpers.Report('Faixas ignoradas por falta de Genre — ' + missingGenre)
}
if (missingMonth > 0) {
  _helpers.Report('Faixas ignoradas por falta de tag mensal válida — ' + missingMonth)
}
if (missingId > 0) {
  _helpers.Report('Faixas ignoradas por falta de identificador — ' + missingId)
}
_helpers.Log('Fim do script — ' + created + ' criadas, ' + updated + ' atualizadas, ' + added + ' inclusões preparadas')
