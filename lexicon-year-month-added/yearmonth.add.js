// Ação do Lexicon DJ. O campo dateAdded usa o formato ISO AAAA-MM-DD.
const categoryLabel = 'Year-Month Added'
const selected = _vars.tracksSelected

function monthOf(value) {
  if (value && typeof value.toISOString === 'function' && !isNaN(value.getTime())) {
    value = value.toISOString()
  }

  if (typeof value !== 'string' || value.length < 10) {
    return null
  }

  // Valida o dia, inclusive em anos bissextos. Preserva a data escrita no
  // campo ISO, sem deslocar o mês ao converter para o fuso do computador.
  const date = value.slice(0, 10)
  const midnight = new Date(date + 'T00:00:00Z')
  if (isNaN(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== date) {
    return null
  }
  if (value.length > 10 && (value[10] !== 'T' || isNaN(new Date(value).getTime()))) {
    return null
  }
  return date.slice(0, 7)
}

// Agrupar primeiro evita criar a categoria se não houver faixas válidas.
const groups = {}
let invalidDates = 0
let invalidTags = 0
for (const track of selected) {
  const month = monthOf(track.dateAdded)
  if (!month) {
    invalidDates += 1
  } else if (!Array.isArray(track.tags)) {
    invalidTags += 1
  } else {
    if (!groups[month]) {
      groups[month] = { tracks: [], ids: [] }
    }
    groups[month].tracks.push(track)
  }
}

const months = Object.keys(groups).sort()
let created = 0
let added = 0
let unchanged = 0

if (months.length > 0) {
  const categories = _vars.customTagCategories || _vars.customTagsCategories
  if (!categories || !_vars.customTags) {
    throw new Error('O Lexicon não forneceu as categorias e tags. Confira as permissões do plugin.')
  }
  let category = categories.find(item => item.label === categoryLabel)
  if (!category) {
    category = await _library.customTagCategory.create({ label: categoryLabel })
    if (!category || category.id == null) {
      throw new Error('O Lexicon não conseguiu criar a categoria Year-Month Added.')
    }
  }

  // Um nome igual em outra categoria não identifica a mesma tag.
  for (const tag of _vars.customTags) {
    if (tag.categoryId === category.id && Object.hasOwn(groups, tag.label)) {
      groups[tag.label].ids.push(tag.id)
    }
  }

  for (const month of months) {
    const group = groups[month]
    if (group.ids.length === 0) {
      const tag = await _library.customTag.create({ label: month, categoryId: category.id })
      if (!tag || tag.id == null || tag.categoryId !== category.id) {
        throw new Error('Não foi possível criar a tag ' + month + ' em Year-Month Added.')
      }
      group.ids.push(tag.id)
      created += 1
    }

    for (const track of group.tracks) {
      if (group.ids.some(id => track.tags.includes(id))) {
        unchanged += 1
      } else {
        track.tags.push(group.ids[0])
        added += 1
      }
    }
  }
}

if (selected.length === 0) {
  _helpers.Report('Selecione as faixas no Lexicon e execute Year-Month Added novamente.')
} else {
  _helpers.Report('Faixas selecionadas — ' + selected.length)
  if (months.length > 0 && months.length <= 12) {
    _helpers.Report('Meses da seleção — ' + months.join(', '))
  }
  _helpers.Report('Tags mensais criadas — ' + created)
  _helpers.Report('Faixas que receberam a tag — ' + added)
  _helpers.Report('Faixas que já tinham a tag — ' + unchanged)
  if (invalidDates > 0) {
    _helpers.Report('Ignoradas por Date Added ausente ou inválido — ' + invalidDates)
  }
  if (invalidTags > 0) {
    _helpers.Report('Ignoradas por falta da lista de tags — ' + invalidTags)
  }
}
