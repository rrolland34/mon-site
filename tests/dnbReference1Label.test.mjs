import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import series from'../exercices/dnb/sujet_de_reference_num_1_septembre_2026_gen.js';
test('Libellé référence 1 : seule substitution autorisée, toutes représentations conservées',async()=>{
 const folder=new URL('./fixtures/maintenance/automatismes-lot-11/',import.meta.url);
 const before=await readFile(new URL('dnbReference1.before-label.js',folder),'utf8');const current=await readFile(new URL('../exercices/dnb/sujet_de_reference_num_1_septembre_2026_gen.js',import.meta.url),'utf8');
 assert.equal(current,before.replace("subtitle: 'Somme de fractions'","subtitle: 'Soustraction de fractions'")
   .replace(String.raw`\(3a-1-4(2a+3)=3a-1-8a-12\)<br>\(3a-1-4(2a+3)=-5a-13\)`,
     String.raw`\(3a-1-4(2a+3)=3a-1-8a-12=-5a-13\)`));
 const expected=JSON.parse(await readFile(new URL('reference1.before-label.json',folder),'utf8'));expected.questions[0].subtitle='Soustraction de fractions';
 const actual=JSON.parse(JSON.stringify(series,(_,v)=>typeof v==='function'?{function:v.toString()}:v));
 // La projection et le rendu de Q6 ont leurs propres assertions de présentation.
 actual.questions=actual.questions.filter(q=>q.id!=='q6');
 expected.questions=expected.questions.filter(q=>q.id!=='q6');
 assert.deepEqual(actual,expected);
});
