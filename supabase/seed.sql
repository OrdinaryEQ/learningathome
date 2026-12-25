with s as(insert into subjects(name,slug) values('Mathematics','mathematics') returning id),
c as(insert into categories(subject_id,name) select id,'Algebra' from s returning id)
insert into topics(category_id,name,slug,description,difficulty,lesson) select id,'Linear equations','linear-equations','Solve for one unknown.','Introductory',
$$A linear equation has a variable raised only to the first power, such as 2x + 3 = 11.

Key idea: do the same operation to both sides to keep them equal. Undo addition or subtraction first, then multiplication or division.

Example 1: 2x + 3 = 11. Subtract 3: 2x = 8. Divide by 2: x = 4.

Example 2: 5x - 4 = 2x + 8. Subtract 2x: 3x - 4 = 8. Add 4: 3x = 12, so x = 4.

Example 3: 3(x - 1) = 12. Divide by 3: x - 1 = 4, so x = 5.

Common mistake: changing only one side.

Summary: isolate the variable, then check by substituting.$$ from c;

do $$ declare r record; q uuid; t uuid; begin
 select id into t from topics where slug='linear-equations';
 for r in select * from (values
 ('practice',1,'x + 7 = 12','5','Subtract 7 from both sides.'),
 ('practice',2,'4x - 1 = 19','5','Add 1, then divide by 4.'),
 ('assessment',1,'x + 4 = 9','5','Subtract 4.'),
 ('assessment',1,'x - 6 = 2','8','Add 6.'),
 ('assessment',1,'3x = 21','7','Divide by 3.'),
 ('assessment',1,'x / 4 = 3','12','Multiply by 4.'),
 ('assessment',2,'2x + 5 = 17','6','2x = 12, so x = 6.'),
 ('assessment',2,'5x - 8 = 27','7','5x = 35, so x = 7.'),
 ('assessment',2,'x / 3 + 2 = 6','12','x / 3 = 4, so x = 12.'),
 ('assessment',2,'9 - 2x = 1','4','-2x = -8, so x = 4.'),
 ('assessment',3,'6x + 2 = 2x + 22','5','4x = 20, so x = 5.'),
 ('assessment',3,'4(x - 3) = 2x + 6','9','4x - 12 = 2x + 6, so 2x = 18.'),
 ('assessment',3,'3(2x + 1) = 5x - 4','-7','6x + 3 = 5x - 4, so x = -7.'),
 ('assessment',3,'2(3x - 4) = 4x + 10','9','6x - 8 = 4x + 10, so 2x = 18 and x = 9.'),
 ('assessment',3,'x / 2 - 3 = x / 5','10','3x / 10 = 3, so x = 10.')
 ) v(pool,d,p,a,e) loop
  insert into questions(topic_id,pool,kind,difficulty,prompt) values(t,r.pool,'number',r.d,'Solve for x: '||r.p) returning id into q;
  insert into answer_keys values(q,array[r.a],r.e);
 end loop; end $$;
