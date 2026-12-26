-- Run after 003. Safe to rerun: existing rows are kept, not overwritten.
do $do$
declare
  r jsonb; q jsonb; n int; s uuid; c uuid; u uuid; t uuid; qid uuid;
begin
for r in select * from jsonb_array_elements($j$[
{"s":"Mathematics","c":"Geometry","u":"Measurement","slug":"rectangle-area-perimeter","name":"Area and perimeter of rectangles","desc":"Measure the space inside and the distance around a rectangle.","level":"Introductory","g":[3,4],
"obj":["Find perimeter and area","Choose the correct units","Find a missing side"],
"lesson":"Perimeter is the distance around a shape. Area is the number of unit squares that cover it.\n\nFor a rectangle with length l and width w:\nPerimeter = l + w + l + w\nArea = l × w\n\nPerimeter uses units such as cm. Area uses square units such as square cm.\n\nExample 1: a 6 cm by 4 cm rectangle has perimeter 6 + 4 + 6 + 4 = 20 cm and area 6 × 4 = 24 square cm.\n\nExample 2: a rectangle has area 35 and width 5. Its length is 35 ÷ 5 = 7.\n\nCommon mistake: adding the sides when the question asks for area.",
"q":[[1,"Perimeter of a 5 by 3 rectangle?","16","5 + 3 + 5 + 3 = 16."],[1,"Area of a 5 by 3 rectangle?","15","5 × 3 = 15."],[1,"Perimeter of a square with side 4?","16","Four sides of 4 make 16."],[2,"Area 24, width 4. What is the length?","6","24 ÷ 4 = 6."],[2,"Perimeter 18, length 6. What is the width?","3","Half of 18 is 9, and 9 - 6 = 3."],
[1,"Area of a 7 by 2 rectangle?","14","7 × 2 = 14."],[1,"Perimeter of a 7 by 2 rectangle?","18","7 + 2 + 7 + 2 = 18."],[2,"Area of a square with side 9?","81","9 × 9 = 81."],[2,"Area 42, length 7. What is the width?","6","42 ÷ 7 = 6."],[3,"A square has perimeter 20. What is its area?","25","Each side is 20 ÷ 4 = 5, and 5 × 5 = 25."]]},
{"s":"English","c":"Grammar and Mechanics","u":"Sentence Agreement","slug":"subject-verb-agreement","name":"Subject-verb agreement","desc":"Match present tense verbs to their subjects.","level":"Introductory","g":[3,4,5],
"obj":["Identify the subject","Choose singular or plural verbs","Handle words between subject and verb"],
"lesson":"The subject is who or what the sentence is about. In the present tense, the verb must agree with it.\n\nA singular subject (he, she, it, the dog) usually takes a verb ending in -s: The dog runs.\nA plural subject (they, the dogs) takes the verb without -s: The dogs run.\nI and you also take the form without -s: I run, you run.\n\nExample 1: Words between the subject and verb do not change the subject. The box of crayons is open, because the subject is box.\n\nExample 2: Two subjects joined by and are usually plural: Maya and Leo play.\n\nExample 3: Each and every are singular: Each student has a book.",
"q":[[1,"The cat ___ on the mat.","sleeps","Cat is singular.",["sleep","sleeps"]],[1,"The birds ___ every morning.","sing","Birds is plural.",["sing","sings"]],[1,"She ___ to school.","walks","She is singular.",["walk","walks"]],[2,"Sam and Ana ___ soccer.","play","Two people joined by and are plural.",["play","plays"]],[2,"The bag of apples ___ heavy.","is","The subject is bag.",["is","are"]],
[1,"My brother ___ milk.","drinks","Brother is singular.",["drink","drinks"]],[1,"They ___ happy.","are","They is plural.",["is","are"]],[2,"Each player ___ a number.","has","Each is singular.",["has","have"]],[2,"The flowers in the vase ___ fresh.","look","The subject is flowers.",["look","looks"]],[3,"Every one of the windows ___ closed.","is","The subject is one, which is singular.",["is","are"]]]},
{"s":"Science","c":"Physics","u":"Matter","slug":"density","name":"Density","desc":"Relate mass, volume and floating.","level":"Intermediate","g":[6,7,8],
"obj":["Calculate density","Rearrange for mass or volume","Predict floating"],
"lesson":"Density tells how much mass is packed into each unit of volume.\n\ndensity = mass ÷ volume\n\nMass is often measured in grams and volume in cubic centimetres, so density is in g/cm³.\n\nExample 1: a 20 g block with volume 10 cm³ has density 20 ÷ 10 = 2 g/cm³.\n\nExample 2: mass = density × volume. At 3 g/cm³, 4 cm³ has mass 12 g.\n\nExample 3: volume = mass ÷ density.\n\nWater has a density of about 1 g/cm³. A solid object with a lower average density floats in water; one with a higher density sinks. Cutting a uniform material in half does not change its density.",
"q":[[1,"Mass 30 g, volume 10 cm³. Density in g/cm³?","3","30 ÷ 10 = 3."],[1,"Mass 8 g, volume 2 cm³. Density in g/cm³?","4","8 ÷ 2 = 4."],[2,"Density 2 g/cm³, volume 7 cm³. Mass in g?","14","2 × 7 = 14."],[2,"Mass 45 g, density 9 g/cm³. Volume in cm³?","5","45 ÷ 9 = 5."],[1,"An object of density 0.6 g/cm³ is placed in water. What happens?","It floats","It is less dense than water.",["It floats","It sinks"]],
[1,"Mass 50 g, volume 25 cm³. Density in g/cm³?","2","50 ÷ 25 = 2."],[1,"Which object sinks in water?","Density 2.7 g/cm³","It is denser than water.",["Density 0.9 g/cm³","Density 2.7 g/cm³"]],[2,"Density 5 g/cm³, volume 6 cm³. Mass in g?","30","5 × 6 = 30."],[2,"A uniform block is cut in half. Its density...","stays the same","Mass and volume both halve.",["halves","stays the same","doubles"]],[3,"A 2 cm cube has mass 24 g. Density in g/cm³?","3","Volume is 8 cm³, and 24 ÷ 8 = 3."]]},
{"s":"Spanish","c":"Grammar","u":"Present Tense","slug":"spanish-ar-verbs","name":"Present tense -ar verbs","desc":"Conjugate regular -ar verbs.","level":"Introductory","g":[6,7,8,9],
"obj":["Find the verb stem","Use all present tense endings","Match verbs to subjects"],
"lesson":"Regular -ar verbs follow one pattern. Remove -ar to get the stem, then add the ending for the subject.\n\nyo: -o\ntú: -as\nél, ella, usted: -a\nnosotros: -amos\nvosotros (Spain): -áis\nellos, ellas, ustedes: -an\n\nExample with hablar (to speak): hablo, hablas, habla, hablamos, habláis, hablan.\n\nExample sentences:\nYo estudio español. (I study Spanish.)\nNosotros caminamos. (We walk.)\n\nSpanish often leaves out the subject because the ending shows it.",
"q":[[1,"Yo ___ (hablar).","hablo","Yo takes -o.",["hablo","hablas","habla"]],[1,"Tú ___ (cantar).","cantas","Tú takes -as.",["canto","cantas","canta"]],[1,"Ella ___ (bailar).","baila","Ella takes -a.",["bailas","baila","bailan"]],[2,"Nosotros ___ (estudiar).","estudiamos","Nosotros takes -amos.",["estudian","estudiamos","estudio"]],[2,"Ellos ___ (trabajar).","trabajan","Ellos takes -an.",["trabajan","trabaja","trabajas"]],
[1,"Yo ___ (caminar).","camino","Yo takes -o.",["camina","camino","caminas"]],[1,"Usted ___ (mirar).","mira","Usted takes -a.",["miras","mira","miro"]],[2,"Ustedes ___ (comprar).","compran","Ustedes takes -an.",["compran","compramos","compra"]],[2,"María y yo ___ (nadar).","nadamos","María and I means we.",["nadan","nadamos","nado"]],[3,"What does 'Escuchamos música' mean?","We listen to music","The -amos ending means we.",["They listen to music","We listen to music","I listen to music"]]]}
]$j$::jsonb) loop
  insert into public.subjects(name,slug) values (r->>'s', lower(r->>'s')) on conflict (slug) do nothing;
  select id into s from public.subjects where slug = lower(r->>'s');
  select id into c from public.categories where subject_id = s and name = r->>'c' limit 1;
  if c is null then insert into public.categories(subject_id,name) values (s, r->>'c') returning id into c; end if;
  insert into public.units(category_id,name,slug) values (c, r->>'u', lower(replace(r->>'u',' ','-'))) on conflict (category_id,slug) do nothing;
  select id into u from public.units where category_id = c and slug = lower(replace(r->>'u',' ','-'));
  insert into public.topics(category_id,unit_id,name,slug,description,difficulty,lesson,objectives)
    values (c,u,r->>'name',r->>'slug',r->>'desc',r->>'level',r->>'lesson', array(select jsonb_array_elements_text(r->'obj')))
    on conflict (slug) do nothing;
  select id into t from public.topics where slug = r->>'slug';
  insert into public.topic_grades select t, g::smallint from jsonb_array_elements_text(r->'g') g on conflict do nothing;
  n := 0;
  for q in select * from jsonb_array_elements(r->'q') loop
    n := n + 1; qid := md5((r->>'slug') || ':' || n)::uuid;
    insert into public.questions(id,topic_id,pool,kind,difficulty,prompt,options)
      values (qid,t,case when n <= 5 then 'practice' else 'assessment' end,
        case when jsonb_array_length(q) > 4 then 'choice' else 'number' end,
        (q->>0)::int, q->>1,
        case when jsonb_array_length(q) > 4 then array(select jsonb_array_elements_text(q->4)) end)
      on conflict (id) do nothing;
    insert into public.answer_keys values (qid, array[q->>2], q->>3) on conflict (question_id) do nothing;
  end loop;
end loop;
end $do$;
