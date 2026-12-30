import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ENGINEERING_TRACKS, ENGINEERING_SECTIONS, SCENARIOS, LIVE_SCENARIOS, publishedScenarios, scenarioPaths } from '../src/data/engineering.js';
import { checkEngineering, validateScenarioContent, validateScenarioContract, resolveScenarioFile } from '../scripts/check-engineering.mjs';
import { scaffoldEngineeringEntry, scenarioEntrySources } from '../scripts/scaffold-engineering.mjs';
import { buildPuzzleNarrationPlan, PUZZLE_NARRATION_VOICES, PLAYBACK_POLICY, CACHE_CONTROL, CONTENT_TYPE } from '../scripts/narration/puzzle-narration-pipeline.mjs';
import { buildPublicationReceipt, expectedTrackObjectKey, buildPlanForSlug, buildInstalledPlanForSlug } from '../scripts/narration/release-contract.mjs';
import { buildPuzzleNarrationSegments } from '../src/lib/puzzleNarration.js';

const hash = input => createHash('sha256').update(input).digest('hex');
// These temporary protocol fixtures are not authored scenarios or published content.
function fixture(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'algonow-engineering-')));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const scenario = {slug:'contract-probe',title:'Validation fixture',summary:'Structural test data.',pageTitle:'Validation fixture page',description:'Structural test data for the engineering checker, long enough to pass the search-facing description gate.',track:'rag',language:'python',status:'draft',difficulty:'foundation',durationMinutes:20,skills:['Protocol validation'],authoringModel:'Claude Fable 5'};
  const paths = scenarioPaths(scenario.slug);
  const directory = path.join(root,paths.directory);
  const write = (file,value) => { fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true}); fs.writeFileSync(path.join(root,file),value); };
  write('package.json','{"type":"module"}');
  scaffoldEngineeringEntry(scenario,{root});
  const sources = {
    'python/pyproject.toml':'[project]\nname = "contract-probe"\nversion = "0.0.0"\nrequires-python = ">=3.11"\ndependencies = []\n',
    'python/src/probe/__init__.py':'',
    'python/src/probe/starter.py':'VALUE = None\n',
    'python/src/probe/solution.py':'VALUE = 1\n',
    'python/tests/test_probe.py':'import unittest\nfrom probe.solution import VALUE\n\nclass ProtocolTest(unittest.TestCase):\n    def test_correctness(self):\n        self.assertEqual(VALUE, 1)\n    def test_failure(self):\n        with self.assertRaises(ValueError):\n            int("invalid")\n    def test_evaluation(self):\n        self.assertEqual(sum([VALUE]), 1)\n',
    'python/fixtures/probe.json':'[1]\n',
    'visuals/probe.svg':'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0 L10 10" /></svg>',
  };
  for (const [name,value] of Object.entries(sources)) write(`${paths.directory}/${name}`,value);
  const files = [
    {path:'python/src/probe/starter.py',language:'python',role:'starter'},
    {path:'python/src/probe/solution.py',language:'python',role:'reference'},
    {path:'python/tests/test_probe.py',language:'python',role:'test'},
    {path:'python/fixtures/probe.json',language:'json',role:'fixture'},
  ];
  const content = `${files.map((file,i) => `import f${i} from './${file.path}?raw';`).join('\n')}
export const content = {
brief:'Fixture', starter:'Fixture', evidence:'Fixture', solution:'Fixture', visual:'Fixture',
files:[${files.map((file,i) => `{path:${JSON.stringify(file.path)},language:${JSON.stringify(file.language)},role:${JSON.stringify(file.role)},description:'Fixture',source:f${i}}`).join(',')}],
tradeoffs:[{name:'A',preferWhen:'Condition A',cost:'Cost A'},{name:'B',preferWhen:'Condition B',cost:'Cost B'}]
};`;
  write(paths.content,content);
  const narration = ENGINEERING_SECTIONS.map(section => ({section,text:`Structural fixture for ${section}.`}));
  write(paths.narration,`export const narration = ${JSON.stringify(narration)};`);
  const contract = {schemaVersion:1,slug:scenario.slug,track:scenario.track,language:'python',
    system:{context:'Fixture',request:'Fixture',inputs:['Fixture'],outputs:['Fixture'],constraints:['Fixture'],successCriteria:['Fixture']},
    python:{package:'probe',dependencies:'stdlib'},
    fixtures:[{path:'python/fixtures/probe.json',description:'Fixture',sha256:hash(sources['python/fixtures/probe.json'])}],
    checks:['correctness','failure','evaluation'].map(kind => ({id:kind,kind,description:'Fixture',file:'python/tests/test_probe.py',function:`test_${kind}`})),
    visuals:[{kind:'svg',path:'visuals/probe.svg',description:'Fixture',correctness:'Structural fixture only.',check:'evaluation'}],
  };
  const saveContract = () => write(paths.contract,JSON.stringify(contract));
  saveContract();
  return {root,scenario,paths,directory,write,content,contract,narration,saveContract};
}

function primaryFixture(t) {
  const f = fixture(t);
  f.content = f.content.replace('source:f0','source:f0,primary:true').replace('source:f1','source:f1,primary:true');
  f.write(f.paths.content,f.content);
  f.write(`${f.paths.directory}/python/src/probe/starter.py`,"VALUE = None\nif __name__ == '__main__':\n    assert VALUE == 1, 'Implement the exercise'\n");
  f.write(`${f.paths.directory}/python/src/probe/solution.py`,"VALUE = 1\nif __name__ == '__main__':\n    print('OK: fixture complete')\n");
  return f;
}

const runPrimary = f => checkEngineering({root:f.root,scenarios:[f.scenario],includeDrafts:true,runPython:true});

function installSyntheticAudio(f) {
  const plan = buildPuzzleNarrationPlan({slug:f.scenario.slug,narration:f.narration,sourcePath:f.paths.narration});
  const tracks = Object.fromEntries(Object.entries(PUZZLE_NARRATION_VOICES).map(([id,voice]) => {
    const audioHash = hash(`synthetic metadata ${id}`);
    return [id,{...voice,object_key:expectedTrackObjectKey(plan,id,audioHash),content_type:CONTENT_TYPE,cache_control:CACHE_CONTROL,bytes:2048,sha256:audioHash,
      request_parts:plan.requests.map(r => ({request_index:r.index,request_sha256:r.sha256,bytes:2048,sha256:audioHash}))}];
  }));
  const manifest = {schema_version:1,content_id:plan.contentId,source_path:plan.sourcePath,source_sha256:plan.sourceHash,source_characters:plan.charactersPerVoice,
    recipe:plan.recipe,recipe_sha256:plan.recipeHash,release_sha256:plan.releaseHash,generated_at:'2026-10-17T00:00:00Z',generated_characters:plan.plannedBillableCharacters,
    ...PLAYBACK_POLICY,request_chunks:plan.requestChunks,assembly:plan.assembly,segments:plan.segments,tracks};
  const receipt = buildPublicationReceipt({manifest,target:{stack:'algonow-test',region:'us-east-2',bucket:'test-private-bucket',distributionId:'E123456789ABC',distributionDomain:'d111111abcdef8.cloudfront.net'},
    plan,resultsByTrack:{aoede:'uploaded',algieba:'uploaded'}});
  f.write(f.paths.manifest,JSON.stringify(manifest)); f.write(f.paths.receipt,JSON.stringify(receipt));
  return {manifest,receipt};
}

test('engineering registry uses six tracks and exposes only published scenarios', async () => {
  assert.deepEqual(ENGINEERING_TRACKS.map(t => t.id),['rag','data-pipelines','fine-tuning','distillation','evaluation','serving']);
  assert.deepEqual(LIVE_SCENARIOS,publishedScenarios(SCENARIOS));
  assert.deepEqual((await checkEngineering()).errors,[]);
});

test('publication projection excludes drafts and derives canonical scenario routes', () => {
  const rows = publishedScenarios([{slug:'one',status:'draft'},{slug:'two',status:'published',title:'T',href:'/wrong/'}]);
  assert.equal(rows.length,1); assert.equal(rows[0].href,'/scenarios/two/');
  assert.equal(rows[0].html,'scenarios/two/index.html'); assert.equal(rows[0].vite,'scenario-two');
  assert.throws(() => scenarioPaths('../escape'));
});

test('registry rejects non-Python, non-engineering, duplicate, and legacy-shaped rows', async t => {
  const f=fixture(t);
  const bad={...f.scenario,language:'javascript',track:'sorting',algorithm:'A',heuristic:'B',authoringModel:'  '};
  const result=await checkEngineering({root:f.root,scenarios:[bad,bad]});
  for(const pattern of [/must be python/,/engineering track/,/Duplicate/,/pairing schema/,/attributed/]) assert.match(result.errors.join('\n'),pattern);
});

test('scenario authorship is mandatory and independent of model name', async t => {
  const {scenario, root} = fixture(t);
  const {scenarioAuthor} = await import('../scripts/unit-tooling/author.mjs');
  for (const authoringModel of ['Claude Fable 5', 'OpenAI GPT-6 (Codex)', 'Future contributor 1']) {
    const s = {...scenario,authoringModel};
    assert.equal(scenarioAuthor(s.slug,[s]),authoringModel);
    assert.deepEqual((await checkEngineering({root,scenarios:[s],includeDrafts:true})).errors,[]);
  }
  for (const authoringModel of [null,undefined,42,'','   ','a\nb','a\rb','a\u2028b']) {
    const s = {...scenario,authoringModel};
    assert.throws(() => scenarioAuthor(s.slug,[s]),/attributed/);
    assert.match((await checkEngineering({root,scenarios:[s]})).errors.join('\n'),/attributed/);
  }
  assert.throws(() => scenarioAuthor(scenario.slug,[]),/exactly one/);
  assert.throws(() => scenarioAuthor(scenario.slug,[scenario,scenario]),/exactly one/);
});

test('complete draft package runs real Python tests but remains unpublished', async t => {
  const f=fixture(t);
  const result=await checkEngineering({root:f.root,scenarios:[f.scenario],includeDrafts:true,runPython:true});
  assert.deepEqual(result.errors,[]); assert.equal(result.published,0); assert.deepEqual(result.checked,[f.scenario.slug]);
  const releasePlan=await buildPlanForSlug(f.scenario.slug,{root:f.root});
  assert.equal(releasePlan.sourcePath,f.paths.narration);
  assert.match(releasePlan.sourceHash,/^[a-f0-9]{64}$/);
});

test('test runner rejects failure and zero discovered tests', async t => {
  const f=fixture(t);
  f.write(`${f.paths.directory}/python/src/probe/solution.py`,'VALUE = 2\n');
  let result=await checkEngineering({root:f.root,scenarios:[f.scenario],includeDrafts:true,runPython:true});
  assert.match(result.errors.join('\n'),/Python unittest failed/);
  f.write(`${f.paths.directory}/python/tests/test_probe.py`,'def test_correctness(): pass\ndef test_failure(): pass\ndef test_evaluation(): pass\n');
  result=await checkEngineering({root:f.root,scenarios:[f.scenario],includeDrafts:true,runPython:true});
  assert.match(result.errors.join('\n'),/ran no tests/);
});

test('fixture drift, missing test symbols, and unrelated visual checks fail', t => {
  const f=fixture(t);
  f.contract.fixtures[0].sha256='0'.repeat(64);
  f.contract.checks[0].function='test_absent'; f.contract.visuals[0].check='absent';
  const errors=validateScenarioContract(f.contract,f.scenario,{directory:f.directory}).join('\n');
  assert.match(errors,/fixture hash mismatch/); assert.match(errors,/named test function is missing/); assert.match(errors,/declared executable check/);
});

test('package rejects foreign executable source and escaping asset paths', t => {
  const f=fixture(t);
  f.write(`${f.paths.directory}/python/solution.js`,'throw 0;');
  f.contract.fixtures[0].path='../../outside.json';
  const errors=validateScenarioContract(f.contract,f.scenario,{directory:f.directory}).join('\n');
  assert.match(errors,/non-Python executable/); assert.match(errors,/Unsafe relative/);
  assert.throws(()=>resolveScenarioFile(f.directory,'C:/outside.py'));
  assert.throws(()=>resolveScenarioFile(f.directory,'../outside.py'));
});

test('content files must reference actual raw imports with Python executable roles', t => {
  const f=fixture(t);
  assert.deepEqual(validateScenarioContent(f.content,{directory:f.directory}),[]);
  assert.match(validateScenarioContent(f.content.replace('source:f0',"source:'copied snippet'"),{directory:f.directory}).join('\n'),/actual file/);
  assert.match(validateScenarioContent(f.content.replace("language:\"python\"","language:\"text\""),{directory:f.directory}).join('\n'),/must be Python/);
  assert.match(validateScenarioContent('export const content = null;',{directory:f.directory}).join('\n'),/literal content object/);
});

test('primary selection needs one literal Python starter and reference together', t => {
  const f = primaryFixture(t);
  const check = source => validateScenarioContent(source,{directory:f.directory}).join('\n');
  assert.equal(check(f.content),'');
  for (const value of ['false','"true"','1','null','undefined','!false']) {
    assert.match(check(f.content.replace('primary:true',`primary:${value}`)),/primary must be a single literal/);
  }
  assert.match(check(f.content.replace('primary:true','primary:true,primary:true')),/primary must be a single literal/);
  assert.match(check(f.content.replace('primary:true',"['primary']:true")),/primary must be a single literal/);
  assert.match(check(f.content.replace('primary:true','primary:true,...flags')),/without spreads/);
  assert.match(check(f.content.replace('primary:true',"primary:true,['pri'+'mary']:false")),/computed properties/);
  assert.match(check(f.content.replace('source:f1,primary:true','source:f1')),/exactly one primary reference/);
  assert.match(check(f.content.replace('source:f0,primary:true','source:f0')),/exactly one primary starter/);
  assert.match(check(f.content.replace('role:"test"','role:"starter"').replace('source:f2','source:f2,primary:true')),/exactly one primary starter/);
  assert.match(check(f.content.replace('role:"test"','role:"reference"').replace('source:f2','source:f2,primary:true')),/exactly one primary reference/);
  assert.match(check(f.content.replace('source:f3','source:f3,primary:true')),/primary files must be Python starter or reference/);
  assert.match(check(f.content.replace('language:"python"','language:"text"')),/primary files must be Python/);
  assert.match(check(f.content.replace('source:f0',"source:'copied code'")),/source must be imported from the actual file/);
});

test('a worked lesson may leave out the source of a file it does not render, which must still exist; its primary files and every file of a page that renders them all keep theirs', t => {
  const f = primaryFixture(t);
  const check = (source, directory = f.directory) => validateScenarioContent(source,{directory}).join('\n');
  const without = (source, i) => source.replace(new RegExp(`import f${i} from [^\\n]+\\n`), '').replace(`,source:f${i}`, '');
  assert.equal(check(without(without(f.content, 2), 3)), '');
  assert.match(check(without(f.content, 2).replace('python/tests/test_probe.py', 'python/tests/test_gone.py')), /test_gone\.py: declared file does not exist/);
  assert.match(check(without(f.content, 2).replace('python/tests/test_probe.py', '../outside.py')), /Unsafe relative file path/);
  assert.match(check(without(f.content, 0)), /starter\.py: source must be imported from the actual file/);
  assert.match(check(without(f.content, 1)), /solution\.py: source must be imported from the actual file/);
  assert.match(check(without(f.content, 2).replace(',source:f3', ",source:'copied'")), /probe\.json: source must be imported from the actual file/);
  const plain = fixture(t);
  assert.equal(check(plain.content, plain.directory), '');
  assert.match(check(without(plain.content, 2), plain.directory), /test_probe\.py: source must be imported from the actual file/);
});

test('starter exit contract accepts only integer zero or one', t => {
  const f = fixture(t);
  const check = () => validateScenarioContract(f.contract,f.scenario,{directory:f.directory}).join('\n');
  assert.equal(check(),'');
  for (const value of [0,1]) {
    f.contract.python.starterExitCode = value;
    assert.equal(check(),'');
  }
  for (const value of [-1,2,1.5,'1',false,null]) {
    f.contract.python.starterExitCode = value;
    assert.match(check(),/python.starterExitCode must be integer 0 or 1/);
  }
});

test('primary files run alone in separate clean directories without inherited Python paths or credentials', async t => {
  const f = primaryFixture(t);
  const isolation = "    import os, sys\n    from pathlib import Path\n    assert sys.flags.isolated == 1\n    assert sys.flags.no_site == 1\n    assert 'PYTHONPATH' not in os.environ\n    assert 'ALGONOW_ISOLATION_PROBE' not in os.environ\n    assert {p.name for p in Path.cwd().iterdir()} == {Path(__file__).name}\n";
  f.write(`${f.paths.directory}/python/src/probe/solution.py`,"VALUE = 1\nif __name__ == '__main__':\n" + isolation + "    Path('reference-run-marker').write_text('test')\n    print('OK')\n");
  f.write(`${f.paths.directory}/python/src/probe/starter.py`,"VALUE = None\nif __name__ == '__main__':\n" + isolation + "    print('Starter isolation checked')\n");
  f.contract.python.starterExitCode = 0; f.saveContract();
  const previous = {PYTHONPATH:process.env.PYTHONPATH,ALGONOW_ISOLATION_PROBE:process.env.ALGONOW_ISOLATION_PROBE};
  const temporaryNames = () => fs.readdirSync(os.tmpdir()).filter(name => name.startsWith('algonow-standalone-')).sort();
  const before = temporaryNames();
  try {
    process.env.PYTHONPATH = path.join(f.directory,'python','src');
    process.env.ALGONOW_ISOLATION_PROBE = 'synthetic-test-value';
    assert.deepEqual((await runPrimary(f)).errors,[]);
    assert.deepEqual(temporaryNames(),before,'standalone temporary directories must be cleaned up');
  } finally {
    for (const [key,value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test('starter intentional assertion is accepted, while a successful starter needs an explicit zero exit contract', async t => {
  const f = primaryFixture(t);
  assert.deepEqual((await runPrimary(f)).errors,[]);
  f.write(`${f.paths.directory}/python/src/probe/starter.py`,'VALUE = None\n');
  assert.match((await runPrimary(f)).errors.join('\n'),/Primary starter.*expected exit 1, got 0/);
  f.contract.python.starterExitCode = 0; f.saveContract();
  assert.deepEqual((await runPrimary(f)).errors,[]);
});

test('primary reference must succeed and print its own OK marker', async t => {
  const f = primaryFixture(t);
  f.write(`${f.paths.directory}/python/src/probe/solution.py`,"VALUE = 1\nif __name__ == '__main__':\n    print('NOT OK')\n");
  assert.match((await runPrimary(f)).errors.join('\n'),/Primary reference.*must print an OK marker/);
  f.write(`${f.paths.directory}/python/src/probe/solution.py`,"VALUE = 1\nif __name__ == '__main__':\n    raise AssertionError('Reference failure')\n");
  assert.match((await runPrimary(f)).errors.join('\n'),/Primary reference.*expected exit 0, got 1/);
});

test('starter failure from missing sibling imports or fixture files is rejected instead of accepted as expected exit one', async t => {
  const f = primaryFixture(t);
  f.write(`${f.paths.directory}/python/src/probe/sibling.py`,'VALUE = 1\n');
  f.write(`${f.paths.directory}/python/src/probe/fixture.json`,'[1]\n');
  const bodies = [
    'import sibling',
    'from math import nonexistent_algonow_fixture',
    "from pathlib import Path; Path(__file__).with_name('fixture.json').read_text()",
    "raise SystemExit('Missing required fixture file: fixture.json')",
  ];
  for (const body of bodies) {
    f.write(`${f.paths.directory}/python/src/probe/starter.py`,"VALUE = None\nif __name__ == '__main__':\n    " + body + '\n');
    const errors = (await runPrimary(f)).errors.join('\n');
    assert.match(errors,/Primary starter.*isolated run needs an unavailable import or file/);
    assert.doesNotMatch(errors,/Python unittest failed/,'the supporting package must still pass');
  }
});

test('published scenario is blocked by absent, stale, or incomplete recorded narration', async t => {
  const f=fixture(t); f.scenario.status='published'; f.scenario.added='2026-10-17'; f.scenario.listenMinutes=1;
  let result=await checkEngineering({root:f.root,scenarios:[f.scenario]}); assert.ok(result.errors.length);
  const {manifest}=installSyntheticAudio(f);
  result=await checkEngineering({root:f.root,scenarios:[f.scenario]}); assert.deepEqual(result.errors,[]);
  manifest.tracks.algieba.voice_id='wrong'; f.write(f.paths.manifest,JSON.stringify(manifest));
  result=await checkEngineering({root:f.root,scenarios:[f.scenario]}); assert.ok(result.errors.length);
  installSyntheticAudio(f);
  f.write(f.paths.narration,`export const narration = ${JSON.stringify(f.narration.map((n,i)=>i ? n : {...n,text:'Changed canonical prose.'}))};`);
  result=await checkEngineering({root:f.root,scenarios:[f.scenario]}); assert.match(result.errors.join('\n'),/does not match the current source/i);
});

test('receipt inventory must bind both voices to the current release', async t => {
  const f=fixture(t); f.scenario.status='published'; f.scenario.added='2026-10-17'; f.scenario.listenMinutes=1;
  const {receipt}=installSyntheticAudio(f); receipt.objects[0].sha256='0'.repeat(64); f.write(f.paths.receipt,JSON.stringify(receipt));
  const result=await checkEngineering({root:f.root,scenarios:[f.scenario]}); assert.match(result.errors.join('\n'),/receipt does not match/);
});

test('scenario narration sections preserve order while legacy hashes remain current', async () => {
  const segments=buildPuzzleNarrationSegments({slug:'section-probe',narration:ENGINEERING_SECTIONS.map(section=>({section,text:`Fixture ${section}.`}))});
  assert.deepEqual(segments.map(s=>s.id.split('-').at(-1)),ENGINEERING_SECTIONS);
  const manifest=JSON.parse(fs.readFileSync(new URL('../src/data/narration/kalman-covariance-correction.json',import.meta.url),'utf8'));
  assert.equal((await buildInstalledPlanForSlug('kalman-covariance-correction')).sourceHash,manifest.source_sha256);
  assert.notEqual((await buildPlanForSlug('kalman-covariance-correction')).sourceHash,manifest.source_sha256);
});

test('search-facing page title and description are length-gated and must match the entry HTML', async t => {
  const f = fixture(t);
  const run = scenario => checkEngineering({root:f.root,scenarios:[scenario],includeDrafts:true});
  assert.deepEqual((await run(f.scenario)).errors,[]);
  assert.match((await run({...f.scenario,pageTitle:undefined})).errors.join('\n'),/pageTitle is required/);
  assert.match((await run({...f.scenario,pageTitle:'x'.repeat(51)})).errors.join('\n'),/pageTitle must be at most 50 characters \(51\)/);
  assert.match((await run({...f.scenario,pageTitle:f.scenario.title})).errors.join('\n'),/short task name/);
  assert.match((await run({...f.scenario,description:'Too short.'})).errors.join('\n'),/description must run 60 to 155 characters \(10\)/);
  assert.match((await run({...f.scenario,description:'d'.repeat(156)})).errors.join('\n'),/description must run 60 to 155 characters \(156\)/);
  assert.match((await run({...f.scenario,description:f.scenario.summary.padEnd(70,'.')})).errors.join('\n'),/not the summary|registry description/);
  assert.match((await run({...f.scenario,description:f.scenario.description.replace('long','very long')})).errors.join('\n'),/Entry HTML description must be the registry description/);
  assert.match((await run({...f.scenario,pageTitle:'Another fixture page'})).errors.join('\n'),/Entry HTML title must be the registry pageTitle/);
  assert.match((await run({...f.scenario,pageTitle:'Dash \u2014 fixture'})).errors.join('\n'),/em or en dash/);
  const html = scenarioEntrySources({...f.scenario,pageTitle:'Fixture\'s "quoted" <page>'})[f.paths.html];
  assert.match(html,/<title>Fixture's &quot;quoted&quot; &lt;page&gt; \| algonow<\/title>/);
  assert.doesNotMatch(html,/&#39;/);
});

test('entry scaffold includes real page/audio wiring and never overwrites authored files', t => {
  const f=fixture(t); const files=scenarioEntrySources(f.scenario);
  assert.match(files[f.paths.main],/ScenarioPage scenario=\{scenario\} content=\{content\} narrationPlayer=\{narrationPlayer\}/);
  assert.match(files[f.paths.main],/if \(manifestProblem\) throw/);
  assert.match(files[f.paths.html],/https:\/\/algonow.net\/scenarios\/contract-probe\//);
  assert.throws(()=>scaffoldEngineeringEntry(f.scenario,{root:f.root}),/Refusing to overwrite/);
});
