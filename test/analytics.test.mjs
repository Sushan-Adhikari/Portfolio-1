import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeLink, toPath } from '../src/lib/clicks.js'
import { ago, groupPlaces, groupProjects, length, percent, sentence, trend } from '../src/stats/words.js'
import { projectData } from '../src/data/siteData.js'

test('links get names that say what was opened', () => {
  const inProject = { section: 'Projects', sectionId: 'portfolio', item: 'Cosmira' }
  assert.deepEqual(describeLink({ ...inProject, href: 'https://a.b/', label: ' Live\n demo ' }), { kind: 'project', name: 'Cosmira / Live demo' })
  assert.deepEqual(describeLink({ href: 'https://github.com/x', label: 'GitHub', section: 'Contact', sectionId: 'contact' }), { kind: 'link', name: 'Contact / GitHub' })
  assert.equal(describeLink({ href: '/Sushan_Adhikari_CV.pdf', download: true }).name, 'CV / Downloaded')
  assert.equal(describeLink({ href: '/Sushan_Adhikari_CV.pdf' }).name, 'CV / Opened')
  assert.equal(describeLink({ href: 'mailto:a@b.c' }).name, 'Contact / Email address')
  assert.equal(describeLink({ href: '#about', label: 'About' }), null)
  assert.equal(toPath('project', 'Cause or coincidence? / Live demo'), 'project/cause-or-coincidence/live-demo')
})

test('every project link has its own path', () => {
  const paths = [...projectData.items, ...projectData.more].flatMap((p) => (p.links ?? []).map((l) => toPath('project', `${p.title} / ${l.label}`)))
  assert.ok(paths.length > 25)
  assert.equal(new Set(paths).size, paths.length)
})

test('the panel adds up and words things rightly', () => {
  const clicks = [{ kind: 'project', name: 'A / Live demo', times: 2 }, { kind: 'project', name: 'B / Code', times: 5 }, { kind: 'project', name: 'A / Server code', times: 1 }, { kind: 'link', name: 'CV / Opened', times: 9 }]
  assert.deepEqual(groupProjects(clicks), [{ name: 'B', total: 5, demo: 0, code: 5, other: 0 }, { name: 'A', total: 3, demo: 2, code: 1, other: 0 }])
  assert.deepEqual(groupPlaces([{ country: 'IN', opens: 2 }, { country: 'NP', opens: 2 }, { country: 'NP', opens: 1 }]).map((c) => [c.country, c.opens]), [['NP', 3], ['IN', 2]])
  assert.deepEqual([length(40), length(120), length(95)], ['40 seconds', '2 min', '1 min 35 s'])
  assert.deepEqual([percent(1, 3), percent(1, 500), percent(0, 0)], ['33%', 'under 1%', '0%'])
  assert.equal(ago(0, 3 * 3600e3), '3 h ago')
  const day = 86_400_000
  assert.equal(trend(12, 10, 0 + 1, 7, 20 * day), '20% more than in the 7 days before.')
  assert.equal(trend(12, 10, 10 * day, 7, 20 * day), '', 'no comparison before counting had begun')
  assert.equal(sentence({ source: 'Link: cv', device: 'Phone', browser: 'Safari', system: 'iOS', seconds: 40 }), 'Came through your "cv" link, on a phone (Safari, iOS), for 40 seconds.')
})
