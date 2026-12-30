import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const dir = new URL('../lexicon-year-month-added/', import.meta.url)
const config = JSON.parse(readFileSync(new URL('config.json', dir), 'utf8'))
const [action] = config.actions
const script = readFileSync(new URL(action.id + '.js', dir), 'utf8')
// O Lexicon executa a ação em um contexto assíncrono com estas globais.
const AsyncFunction = (async function () {}).constructor
const run = new AsyncFunction('_vars', '_library', '_helpers', script)
const category = { id: 10, label: 'Year-Month Added' }

function library(categories = [], tags = []) {
  const api = {
    customTagCategory: {
      async create(data) {
        const obj = { ...data, id: 100 + categories.length }
        categories.push(obj)
        return obj
      }
    },
    customTag: {
      async create(data) {
        assert.ok(categories.some(c => c.id === data.categoryId))
        const obj = { ...data, id: 200 + tags.length }
        tags.push(obj)
        return obj
      }
    }
  }
  return {
    categories, tags, api,
    async apply(tracks) {
      const report = []
      await run({
        tracksSelected: tracks,
        customTagCategories: categories.slice(),
        customTags: tags.slice()
      }, api, { Report: line => report.push(line) })
      return report.join('\n')
    }
  }
}

test('somente tags das selecionadas e criação de categorias e tags', () => {
  assert.equal(config.actions.length, 1)
  assert.deepEqual(action.config.permissions, {
    track: { read: ['selected'], modify: ['selected'], modifyFields: ['tags'] },
    customTag: { read: ['all'], create: true }
  })
})

test('cria uma tag por mês, mantém as anteriores e aceita reexecução', async () => {
  const db = library()
  const tracks = [
    { dateAdded: '2026-12-01', tags: [3], title: 'A' },
    { dateAdded: '2026-01-12T19:40:11.120Z', tags: [] },
    { dateAdded: '2026-12-31T23:59:59-03:00', tags: [7, 8] }
  ]
  const report = await db.apply(tracks)
  assert.deepEqual(db.categories, [{ id: 100, label: category.label }])
  assert.deepEqual(db.tags, [
    { id: 200, categoryId: 100, label: '2026-01' },
    { id: 201, categoryId: 100, label: '2026-12' }
  ])
  assert.deepEqual(tracks[0], { dateAdded: '2026-12-01', tags: [3, 201], title: 'A' })
  assert.deepEqual(tracks[1].tags, [200])
  assert.deepEqual(tracks[2].tags, [7, 8, 201])
  assert.match(report, /receberam a tag — 3/)
  const before = JSON.stringify([tracks, db.categories, db.tags])
  assert.match(await db.apply(tracks), /já tinham a tag — 3/)
  assert.equal(JSON.stringify([tracks, db.categories, db.tags]), before)
})

test('considera a categoria ao buscar uma tag de mesmo nome', async () => {
  const db = library([{ id: 1, label: 'Outros' }, category], [
    { id: 2, label: '2026-01', categoryId: 1 },
    { id: 3, label: '2026-12', categoryId: 1 },
    { id: 4, label: '2026-01', categoryId: 10 }
  ])
  const tracks = [
    { dateAdded: '2026-01-12', tags: [2] },
    { dateAdded: '2026-12-01', tags: [3] }
  ]
  await db.apply(tracks)
  assert.equal(db.categories.length, 2)
  assert.equal(db.tags.length, 4)
  assert.deepEqual(db.tags[3], { id: 203, label: '2026-12', categoryId: 10 })
  assert.deepEqual(tracks.map(t => t.tags), [[2, 4], [3, 203]])
})

test('não duplica uma associação se já houver dois IDs para o mesmo mês', async () => {
  const db = library([category], [51, 52].map(id => ({ id, label: '2024-02', categoryId: 10 })))
  const tracks = [{ dateAdded: '2024-02-29', tags: [52] }]
  await db.apply(tracks)
  assert.deepEqual(tracks[0].tags, [52])
  assert.equal(db.tags.length, 2)
})

test('seleção vazia e dados inválidos não criam nem a categoria', async () => {
  const db = library()
  assert.match(await db.apply([]), /Selecione/)
  const dates = [undefined, null, '', 'erro', '2026-02-29', '2026-13-01', '2026-11-31',
    '2026-02-29T02:00:00.000Z', '2026-11-11T99:00Z', '2026-12-00', new Date(NaN)]
  const tracks = dates.map(dateAdded => ({ dateAdded, tags: [7] }))
  tracks.push({ dateAdded: '2026-05-05', tags: null })
  const before = structuredClone(tracks)
  const report = await db.apply(tracks)
  assert.match(report, /ausente ou inválido — 11/)
  assert.match(report, /falta da lista de tags — 1/)
  assert.deepEqual(tracks, before)
  assert.deepEqual(db.categories, [])
  assert.deepEqual(db.tags, [])
})

test('virada de ano sem deslocar o dia ISO pelo fuso do computador', async () => {
  const db = library()
  const tracks = ['2025-12-31T23:59:59Z', '2026-01-01T00:00:00.000Z',
    new Date('2026-01-01T00:01:00Z')].map(dateAdded => ({ dateAdded, tags: [] }))
  await db.apply(tracks)
  assert.deepEqual(db.tags.map(t => t.label), ['2025-12', '2026-01'])
  assert.deepEqual(tracks.map(t => t.tags), [[200], [201], [201]])
})

test('uma criação que devolva outra categoria nunca é associada à faixa', async () => {
  const db = library([category])
  db.api.customTag.create = async data => ({ ...data, categoryId: 99, id: 71 })
  const track = { dateAdded: '2026-12-01', tags: [2] }
  await assert.rejects(db.apply([track]), /2026-12/)
  assert.deepEqual(track.tags, [2])
})

test('processa 10 mil faixas sem recriar tags', async () => {
  const db = library()
  const tracks = Array.from({ length: 10000 }, (_, i) => ({
    dateAdded: '2026-' + String(i % 12 + 1).padStart(2, '0') + '-01',
    tags: []
  }))
  await db.apply(tracks)
  await db.apply(tracks)
  assert.equal(db.categories.length, 1)
  assert.equal(db.tags.length, 12)
  assert.ok(tracks.every((track, i) => track.tags.length === 1 && track.tags[0] === 200 + i % 12))
})
