-- Edu Bharat reference curriculum and campus schema.
-- Operational school rows are created per signed-in account, never as shared personal data.

create table if not exists boards (
  id text primary key,
  name text not null,
  state_name text not null
);

create table if not exists plans (
  id text primary key,
  name text not null,
  price_inr integer not null,
  min_students integer not null,
  max_students integer,
  blurb text not null
);

create table if not exists curriculum_nodes (
  id text primary key,
  board_id text not null,
  stage text not null,
  class_label text not null,
  stream text,
  subject text not null,
  chapter_no integer not null,
  chapter_title text not null,
  summary_en text not null,
  summary_hi text not null,
  body_en text not null,
  body_hi text not null
);

create table if not exists practice_questions (
  id text primary key,
  node_id text not null references curriculum_nodes (id) on delete cascade,
  prompt_en text not null,
  prompt_hi text not null,
  options_json text not null,
  answer_index integer not null,
  hint_en text not null,
  hint_hi text not null,
  explanation_en text not null,
  explanation_hi text not null
);

create table if not exists scholarships (
  id text primary key,
  title text not null,
  for_classes text not null,
  eligibility text not null,
  timing_note text not null,
  official_url text not null
);

create table if not exists career_notes (
  id text primary key,
  stage text not null,
  title_en text not null,
  title_hi text not null,
  body_en text not null,
  body_hi text not null
);

create table if not exists profiles (
  user_id text primary key,
  display_name text not null,
  email text not null default '',
  language text not null default 'en',
  theme text not null default 'light',
  active_role text not null default 'school',
  active_school_id text,
  active_learner_id text,
  is_platform_admin boolean not null default false,
  notify_homework boolean not null default true,
  notify_attendance boolean not null default true,
  notify_fees boolean not null default true,
  notify_exams boolean not null default true,
  low_data boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists schools (
  id text primary key,
  owner_user_id text not null,
  name text not null,
  branch_name text not null,
  district text not null,
  state_name text not null,
  board_id text not null,
  medium text not null,
  academic_year text not null,
  plan_id text not null,
  status text not null,
  student_cap integer not null,
  founding boolean not null default false,
  sample boolean not null default false,
  sample_ack boolean not null default false,
  phone text not null default '',
  hostel_enabled boolean not null default false,
  trial_ends_on date,
  created_at timestamptz not null default now()
);
create index if not exists schools_owner_idx on schools (owner_user_id);

create table if not exists memberships (
  id text primary key,
  user_id text not null,
  school_id text not null references schools (id) on delete cascade,
  role text not null,
  unique (user_id, school_id, role)
);
create index if not exists memberships_user_idx on memberships (user_id);

create table if not exists invites (
  code text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  role text not null,
  created_at timestamptz not null default now()
);

create table if not exists learners (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  name text not null,
  class_label text not null,
  section text not null,
  roll_no text not null,
  guardian_name text not null,
  guardian_phone text not null,
  guardian_user_id text,
  linked_user_id text,
  board_id text not null,
  stream text,
  consent_on date not null,
  sample boolean not null default false
);
create index if not exists learners_school_idx on learners (school_id);

create table if not exists staff (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  name text not null,
  role_title text not null,
  subjects text not null,
  assigned_classes text not null default '*'
);

create table if not exists attendance_marks (
  id text primary key,
  school_id text not null,
  owner_user_id text not null,
  learner_id text not null references learners (id) on delete cascade,
  day date not null,
  status text not null,
  unique (learner_id, day)
);

create table if not exists homework (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  title text not null,
  subject text not null,
  class_label text not null,
  due_on date not null,
  instructions text not null,
  created_at timestamptz not null default now()
);

create table if not exists homework_submissions (
  id text primary key,
  homework_id text not null references homework (id) on delete cascade,
  learner_id text not null references learners (id) on delete cascade,
  school_id text not null,
  owner_user_id text not null,
  note text not null default '',
  attachment_name text,
  attachment_data text,
  status text not null default 'submitted',
  feedback text,
  submitted_at timestamptz not null default now(),
  unique (homework_id, learner_id)
);

create table if not exists fee_invoices (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  learner_id text not null references learners (id) on delete cascade,
  title text not null,
  amount_paise integer not null,
  status text not null,
  method text,
  reference_no text,
  receipt_no text,
  paid_on date
);

create table if not exists notices (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  title text not null,
  body text not null,
  audience text not null,
  urgent boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists assessments (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  title text not null,
  subject text not null,
  class_label text not null,
  kind text not null,
  max_marks integer not null
);

create table if not exists assessment_scores (
  id text primary key,
  assessment_id text not null references assessments (id) on delete cascade,
  learner_id text not null references learners (id) on delete cascade,
  school_id text not null,
  owner_user_id text not null,
  marks integer not null,
  unique (assessment_id, learner_id)
);

create table if not exists lesson_progress (
  user_id text not null,
  learner_id text not null references learners (id) on delete cascade,
  node_id text not null,
  primary key (user_id, learner_id, node_id)
);

create table if not exists quiz_attempts (
  id text primary key,
  user_id text not null,
  learner_id text not null references learners (id) on delete cascade,
  node_id text not null,
  score integer not null,
  total integer not null,
  created_at timestamptz not null default now()
);

create table if not exists planner_tasks (
  id text primary key,
  user_id text not null,
  learner_id text not null references learners (id) on delete cascade,
  school_id text not null,
  title text not null,
  day_label text not null,
  done boolean not null default false
);

create table if not exists teacher_materials (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  class_label text not null,
  subject text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  from_role text not null,
  learner_id text references learners (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id text primary key,
  user_id text not null,
  school_id text,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id);

create table if not exists ai_messages (
  id text primary key,
  user_id text not null,
  learner_id text,
  role text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists ai_logs (
  id text primary key,
  user_id text not null,
  created_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id text primary key,
  user_id text not null,
  school_id text,
  action text not null,
  detail text not null,
  created_at timestamptz not null default now()
);
create index if not exists audit_user_idx on audit_logs (user_id);

create table if not exists timetable_slots (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  class_label text not null,
  period_no integer not null,
  subject text not null,
  teacher_name text not null
);

create table if not exists library_books (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  title text not null,
  copies integer not null,
  issued_to text
);

create table if not exists bus_routes (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  name text not null,
  stops text not null,
  vehicle text not null
);

create table if not exists hostel_rooms (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  room_no text not null,
  capacity integer not null,
  occupied integer not null default 0
);

create table if not exists inventory_items (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  name text not null,
  qty integer not null,
  unit text not null,
  reorder_at integer not null
);

create table if not exists expenses (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  category text not null,
  amount_paise integer not null,
  note text not null,
  spent_on date not null
);

create table if not exists leave_requests (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  staff_id text not null,
  from_day date not null,
  to_day date not null,
  reason text not null,
  status text not null
);

create table if not exists salary_slips (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  staff_id text not null,
  month_label text not null,
  amount_paise integer not null,
  status text not null
);

create table if not exists certificates (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  learner_id text not null references learners (id) on delete cascade,
  kind text not null,
  body text not null,
  issued_on date not null
);

create table if not exists school_events (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  title text not null,
  day date not null,
  place text not null
);

create table if not exists documents (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  owner_user_id text not null,
  title text not null,
  note text not null,
  created_at timestamptz not null default now()
);

insert into boards (id, name, state_name) values
  ('rbse', 'Rajasthan Board (RBSE)', 'Rajasthan'),
  ('cbse', 'Central Board (CBSE)', 'India')
on conflict (id) do nothing;

insert into plans (id, name, price_inr, min_students, max_students, blurb) values
  ('starter', 'Starter', 999, 1, 200, 'Up to 200 students'),
  ('growth', 'Growth', 1999, 201, 500, '201 to 500 students'),
  ('professional', 'Professional', 3499, 501, 1000, '501 to 1,000 students'),
  ('enterprise', 'Enterprise', 5999, 1001, 2000, '1,001 to 2,000 students'),
  ('custom', 'Campus custom', 0, 2001, null, 'Above 2,000 students. Custom pricing.')
on conflict (id) do nothing;

insert into scholarships (id, title, for_classes, eligibility, timing_note, official_url) values
  (
    'nsp',
    'National Scholarship Portal',
    '1–12, as per each scheme',
    'Indian students apply with a one-time registration. Each scheme has its own income, category and class rules. The school verifies the application.',
    'For academic year 2026–27 the portal published a student application close of 31 October 2026. That date has passed. Open the portal and read the current notice before you apply.',
    'https://scholarships.gov.in'
  ),
  (
    'nsp-rj',
    'Rajasthan schemes listed on NSP',
    'As printed on the scheme page',
    'Filter the National Scholarship Portal for Rajasthan and for the class the child is in. Do not rely on a forwarded message.',
    'Use the scheme page on the official portal for the live last date.',
    'https://scholarships.gov.in'
  )
on conflict (id) do nothing;

insert into career_notes (id, stage, title_en, title_hi, body_en, body_hi) values
  (
    'career-early',
    'early',
    'Play is the work',
    'खेल ही पढ़ाई है',
    'Name colours, count stairs, and tell a story out loud. No stream choice belongs at this age.',
    'रंग पहचानो, सीढ़ियाँ गिनो, और ज़ोर से कहानी सुनाओ। इस उम्र में स्ट्रीम चुनने की ज़रूरत नहीं।'
  ),
  (
    'career-primary',
    'primary',
    'Build reading and number sense',
    'पढ़ना और संख्या की समझ',
    'Keep a small list of topics the child enjoys. That list is more useful than a job title.',
    'बच्चा किन बातों में मज़ा लेता है, उसकी छोटी सूची बनाओ। नौकरी का नाम अभी ज़रूरी नहीं।'
  ),
  (
    'career-middle',
    'middle',
    'Try subjects before you specialise',
    'विषय आज़माओ',
    'Projects in science, language and community work show strengths. Talk with the class teacher before dropping a subject.',
    'विज्ञान, भाषा और समुदाय के काम से ताकत दिखती है। कोई विषय छोड़ने से पहले कक्षाध्यापक से बात करो।'
  ),
  (
    'career-secondary',
    'secondary',
    'After Class 10: Science, Commerce or Humanities',
    'कक्षा 10 के बाद धारा',
    'Choose from marks, interest and the subjects the school can actually teach. A stream is not a rank. Confirm board rules on the official board site.',
    'अंक, रुचि और स्कूल में पढ़ाई जाने वाली पढ़ाई देखो। धारा कोई रैंक नहीं। नियम आधिकारिक बोर्ड साइट पर जाँचो।'
  ),
  (
    'career-senior',
    'senior',
    'Board exam and next step',
    'बोर्ड और अगला कदम',
    'Finish the board syllabus first. Entrance paths differ by stream and change every year. Use the official board and scholarship sites. Edu Bharat does not invent cut-offs.',
    'पहले बोर्ड का पाठ्यक्रम पूरा करो। प्रवेश के रास्ते हर साल बदलते हैं। आधिकारिक साइट देखो। एडु भारत कट-ऑफ नहीं गढ़ता।'
  )
on conflict (id) do nothing;

insert into curriculum_nodes (
  id, board_id, stage, class_label, stream, subject, chapter_no, chapter_title,
  summary_en, summary_hi, body_en, body_hi
) values
  (
    'node-ukg-letters', 'both', 'early', 'UKG', null, 'Literacy', 1, 'अ and A',
    'Say and trace the first Hindi and English letters.',
    'हिंदी और अंग्रेज़ी के पहले अक्षर बोलो और लिखो।',
    $lesson$अ is the first letter of Hindi. Say it as in अनार. A is the first letter of English. Say it as in apple. Trace each letter in the air, then on paper. Find one thing at home that starts with अ or A. This note is written for Edu Bharat. It is not a page from a textbook.$lesson$,
    $lesson$अ हिंदी का पहला अक्षर है। अनार में जैसा बोलते हो, वैसा बोलो। A अंग्रेज़ी का पहला अक्षर है। apple में जैसा बोलते हो। पहले हवा में लिखो, फिर कागज़ पर। घर में एक चीज़ ढूँढो जो अ या A से शुरू हो। यह नोट एडु भारत का अपना पाठ है, किसी किताब का पन्ना नहीं।$lesson$
  ),
  (
    'node-ukg-numbers', 'both', 'early', 'UKG', null, 'Numbers', 1, '1 to 5',
    'Count five objects and match the numeral.',
    'पाँच चीज़ें गिनो और अंक से मिलाओ।',
    $lesson$Put five stones in a row. Touch each stone and say one, two, three, four, five. The numeral 5 means the whole row, not the last stone only. Take one stone away. Now the row is 4. Count again.$lesson$,
    $lesson$पाँच पत्थर पंक्ति में रखो। हर पत्थर को छूकर बोलो: एक, दो, तीन, चार, पाँच। अंक 5 पूरी पंक्ति है, सिर्फ़ आखिरी पत्थर नहीं। एक पत्थर हटाओ। अब पंक्ति 4 है। फिर गिनो।$lesson$
  ),
  (
    'node-ukg-shapes', 'both', 'early', 'UKG', null, 'Shapes', 1, 'Round and square',
    'A circle rolls. A square has four equal sides.',
    'गोला लुढ़कता है। वर्ग की चार बराबर भुजाएँ होती हैं।',
    $lesson$A circle is round and has no corners. A clock face is a circle. A square has four sides of the same length and four corners. A handkerchief folded neatly can show a square. Sort toys into round and not round.$lesson$,
    $lesson$वृत्त गोल होता है, उसमें कोना नहीं होता। घड़ी का चेहरा वृत्त है। वर्ग की चार भुजाएँ बराबर और चार कोने होते हैं। रूमाल को मोड़कर वर्ग दिखा सकते हो। खिलौनों को गोल और बिना गोल में बाँटो।$lesson$
  ),
  (
    'node-ukg-rhyme', 'both', 'early', 'UKG', null, 'Rhymes', 1, 'Rain rhyme',
    'Listen, clap, and say a short original rhyme.',
    'सुनो, ताली बजाओ, और छोटी कविता बोलो।',
    $lesson$Tap your knees to the beat. Rain on the neem, rain on the well, rain on the school, ring the bell. Say it slowly, then faster. This rhyme was written for Edu Bharat.$lesson$,
    $lesson$ताल पर घुटने थपथपाओ। नीम पर पानी, कुएँ पर पानी, स्कूल पर पानी, घंटी बजाओ रानी। धीरे बोलो, फिर तेज़। यह कविता एडु भारत के लिए लिखी गई है।$lesson$
  ),
  (
    'node-c5-frac', 'both', 'primary', '5', null, 'Mathematics', 2, 'Fractions as equal parts',
    'A fraction names equal parts of one whole.',
    'भिन्न एक पूरे के बराबर हिस्से बताती है।',
    $lesson$If a roti is cut into 2 equal pieces and you eat 1, you ate 1/2. The bottom number, the denominator, is how many equal parts the whole was cut into. The top number, the numerator, is how many of those parts you mean. 1/2 and 2/4 are the same amount of roti if the cuts are equal. Unequal pieces are not fair fractions.$lesson$,
    $lesson$अगर रोटी 2 बराबर टुकड़ों में कटी है और तुम 1 खाते हो, तो तुमने 1/2 खाई। नीचे की संख्या, हर, बताती है कि पूरा कितने बराबर हिस्सों में कटा। ऊपर की संख्या, अंश, बताती है कि उन हिस्सों में से कितने की बात है। बराबर काटने पर 1/2 और 2/4 रोटी का एक ही हिस्सा है। असमान टुकड़े भिन्न नहीं कहलाते।$lesson$
  ),
  (
    'node-c5-water', 'both', 'primary', '5', null, 'EVS', 3, 'Where drinking water comes from',
    'Trace water from source to glass. Do not waste it.',
    'स्रोत से गिलास तक पानी का रास्ता। पानी बर्बाद न करो।',
    $lesson$In many Rajasthan homes, drinking water comes from a tap, a handpump, a tanker or a matki. The source might be a well, a canal or a treatment plant. Boiling or a school-approved filter is for water an adult says is not yet safe. Close the tap while soaping hands. This is a civic habit, not a medical instruction.$lesson$,
    $lesson$राजस्थान के कई घरों में पीने का पानी नल, हैंडपंप, टैंकर या मटकी से आता है। स्रोत कुआँ, नहर या सफ़ाई संयंत्र हो सकता है। उबालना या स्कूल का फ़िल्टर तभी, जब कोई बड़ा कहे कि पानी अभी सुरक्षित नहीं। हाथों पर साबुन लगाते समय नल बंद रखो। यह आदत है, दवा की सलाह नहीं।$lesson$
  ),
  (
    'node-c5-read', 'both', 'primary', '5', null, 'Hindi', 1, 'A short original paragraph',
    'Read aloud and answer who, where and what.',
    'ज़ोर से पढ़ो और कौन, कहाँ, क्या बताओ।',
    $lesson$Meera walked to the Dausa market with her grandfather. They bought methi and a pencil. On the way home she counted the neem trees. There were eleven. Who went to the market? Where is the market? What did they buy?$lesson$,
    $lesson$मीरा अपने दादा के साथ दौसा के बाज़ार गई। उन्होंने मेथी और एक पेंसिल खरीदी। लौटते समय मीरा ने नीम के पेड़ गिने। ग्यारह थे। बाज़ार कौन गया? बाज़ार कहाँ है? उन्होंने क्या खरीदा?$lesson$
  ),
  (
    'node-c8-alg', 'both', 'middle', '8', null, 'Mathematics', 2, 'Letters for unknown numbers',
    'A letter can stand for a number you do not know yet.',
    'अक्षर उस संख्या की जगह आ सकता है जो अभी पता नहीं।',
    $lesson$If a pen costs x rupees and you buy 3 pens, you pay 3x rupees. If 3x = 45, then x = 15. You divide both sides by the same non-zero number. Check: 3 times 15 is 45. Algebra is a way to write this without losing the meaning.$lesson$,
    $lesson$अगर एक कलम x रुपये की है और तुम 3 कलम खरीदते हो, तो तुम 3x रुपये देते हो। अगर 3x = 45, तो x = 15। दोनों तरफ एक ही शून्य-नहीं संख्या से भाग दो। जाँच: 3 गुणा 15 = 45। बीजगणित यही बात लिखने का तरीका है।$lesson$
  ),
  (
    'node-c8-force', 'both', 'middle', '8', null, 'Science', 4, 'Push, pull and force',
    'A force is a push or a pull. It can change speed or shape.',
    'बल धक्का या खिंचाव है। यह गति या आकार बदल सकता है।',
    $lesson$When you kick a football you push it. When you draw water from a well you pull the rope. The football speeds up. A lump of clay changes shape when you press it. Friction is the force that slows a sliding box. None of this needs a formula yet. Name the force in each action: push, pull or friction.$lesson$,
    $lesson$फुटबॉल को लात मारना धक्का है। कुएँ से पानी निकालना रस्सी का खिंचाव है। गेंद तेज़ होती है। मिट्टी दबाने पर आकार बदलती है। घर्षण वह बल है जो खिसकते बक्से को धीमा करता है। अभी सूत्र ज़रूरी नहीं। हर काम में बल का नाम बताओ: धक्का, खिंचाव या घर्षण।$lesson$
  ),
  (
    'node-c8-dausa', 'rbse', 'middle', '8', null, 'Social Science', 1, 'Dausa in Rajasthan',
    'Dausa is a district in Rajasthan. Check maps for borders.',
    'दौसा राजस्थान का ज़िला है। सीमाएँ नक्शे पर जाँचो।',
    $lesson$Dausa district is in Rajasthan. The Rajasthan Board of Secondary Education has its headquarters in Ajmer, not in Dausa. A district is an administrative area. Your village or town sits inside the district. For a map, use a current atlas or the state government map. Do not copy a textbook paragraph into an exam and call it your own.$lesson$,
    $lesson$दौसा ज़िला राजस्थान में है। माध्यमिक शिक्षा बोर्ड का मुख्यालय अजमेर में है, दौसा में नहीं। ज़िला एक प्रशासनिक क्षेत्र है। तुम्हारा गाँव या कस्बा ज़िले के अंदर है। नक्शे के लिए नया एटलस या राज्य सरकार का नक्शा देखो। किताब का अनुच्छेद परीक्षा में अपना बताकर न लिखो।$lesson$
  ),
  (
    'node-c10-quad', 'both', 'secondary', '10', null, 'Mathematics', 4, 'Quadratic equations, first look',
    'An equation with x squared, and no higher power, is quadratic.',
    'जिस समीकरण में x का वर्ग हो और उससे बड़ी घात न हो, वह द्विघात है।',
    $lesson$x^2 - 5x + 6 = 0 is quadratic. One way is to look for two numbers that multiply to 6 and add to -5. Those numbers are -2 and -3. So (x - 2)(x - 3) = 0, and x is 2 or 3. Check both in the original equation. The quadratic formula is the general tool when factoring is hard. This note does not replace the board syllabus or past papers you are allowed to use.$lesson$,
    $lesson$x^2 - 5x + 6 = 0 द्विघात है। दो संख्याएँ ढूँढो जिनका गुणन 6 और योग -5 हो। वे -2 और -3 हैं। इसलिए (x - 2)(x - 3) = 0, और x = 2 या 3। दोनों को मूल समीकरण में जाँचो। जब गुणनखंड कठिन हो तो द्विघात सूत्र काम आता है। यह नोट बोर्ड के पाठ्यक्रम या अनुमत पुराने पत्रों की जगह नहीं लेता।$lesson$
  ),
  (
    'node-c10-life', 'both', 'secondary', '10', null, 'Science', 5, 'Life processes, a map',
    'Nutrition, respiration, transport and excretion keep a body working.',
    'पोषण, श्वसन, परिवहन और उत्सर्जन शरीर को चलाते हैं।',
    $lesson$Plants make food using sunlight, water and carbon dioxide. Animals eat food. Respiration releases energy from food. Blood, in humans, carries materials around the body. Kidneys remove urea in urine. Learn the steps from your prescribed book. This map only names the processes so you know what to revise. It is not a medical guide.$lesson$,
    $lesson$पौधे धूप, पानी और कार्बन डाइऑक्साइड से भोजन बनाते हैं। जंतु भोजन खाते हैं। श्वसन भोजन से ऊर्जा निकालता है। मनुष्य में रक्त पदार्थों को शरीर में ले जाता है। गुर्दे यूरिया को मूत्र में निकालते हैं। चरण अपनी निर्धारित किताब से पढ़ो। यह नक्शा केवल प्रक्रियाएँ गिनाता है। यह चिकित्सा सलाह नहीं है।$lesson$
  ),
  (
    'node-c12-elec', 'both', 'senior', '12', 'science', 'Physics', 1, 'Charge, a starting point',
    $lesson$Like charges repel. Unlike charges attract.$lesson$,
    $lesson$समान आवेश दूर हटते हैं। असमान आवेश आकर्षित होते हैं।$lesson$,
    $lesson$Rub a plastic comb on dry hair and it can pick up small paper bits. The comb has gained a charge. Two combs charged the same way push apart. Charge is measured in coulomb. Coulomb's law gives the force between two point charges. Write the law from your board book and keep the units. Edu Bharat will not invent a numerical constant if you do not have it in front of you.$lesson$,
    $lesson$सूखे बालों पर प्लास्टिक कंघी रगड़ने से वह छोटे कागज़ उठा सकती है। कंघी पर आवेश आ गया। एक तरह से आवेशित दो कंघियाँ दूर हटती हैं। आवेश कूलॉम में मापते हैं। कूलॉम का नियम दो बिंदु आवेशों के बीच बल देता है। नियम अपनी बोर्ड की किताब से लिखो और मात्रक साथ रखो। अगर नियतांक सामने नहीं है तो एडु भारत उसे गढ़ेगा नहीं।$lesson$
  ),
  (
    'node-c12-acc', 'both', 'senior', '12', 'commerce', 'Accountancy', 1, 'What a ledger remembers',
    'Every transaction touches at least two accounts.',
    'हर लेन-देन कम से कम दो खातों को छूता है।',
    $lesson$A school buys chalk and pays cash. Cash goes down. Chalk, an expense or an asset depending on the entry your book uses, is recorded too. Debit and credit are directions in the ledger, not good and bad. Practise with small rupee amounts from class, not with invented company results.$lesson$,
    $lesson$स्कूल चॉक खरीदकर नकद देता है। नकद घटता है। चॉक को भी दर्ज करते हैं, खर्च या संपत्ति, जैसा तुम्हारी किताब कहे। डेबिट और क्रेडिट खाते की दिशाएँ हैं, अच्छा और बुरा नहीं। कक्षा की छोटी राशियों पर अभ्यास करो, काल्पनिक कंपनी के नतीजों पर नहीं।$lesson$
  ),
  (
    'node-c12-hist', 'both', 'senior', '12', 'humanities', 'History', 1, 'How to read a source',
    'Ask who wrote it, when, and for whom.',
    'पूछो किसने लिखा, कब, और किसके लिए।',
    $lesson$A source can be a letter, a law or a newspaper. The writer had a purpose. Compare two sources before you claim a cause. Dates and names should come from a book you can cite. If you are not sure, say you are not sure.$lesson$,
    $lesson$स्रोत पत्र, क़ानून या अखबार हो सकता है। लेखक का एक उद्देश्य था। कारण बताने से पहले दो स्रोत तुलना करो। तारीख और नाम उस किताब से लो जिसे तुम उद्धृत कर सको। पक्का न हो तो कह दो कि पक्का नहीं।$lesson$
  ),
  (
    'node-skill-safety', 'both', 'all', 'all', null, 'Skills', 1, 'Digital safety',
    'Passwords, strangers, and what not to share.',
    'पासवर्ड, अजनबी, और क्या साझा न करें।',
    $lesson$Do not send your home address, school roll number or a guardian's phone number to a stranger in a chat. A password is not for friends. If a message scares you, close it and tell a parent or teacher. Edu Bharat does not show ads to children and does not sell student records.$lesson$,
    $lesson$चैट में किसी अजनबी को अपना पता, रोल नंबर या अभिभावक का फ़ोन न भेजो। पासवर्ड दोस्तों के लिए नहीं है। कोई संदेश डराए तो उसे बंद करो और माता-पिता या शिक्षक को बताओ। एडु भारत बच्चों को विज्ञापन नहीं दिखाता और छात्र रिकॉर्ड नहीं बेचता।$lesson$
  ),
  (
    'node-skill-money', 'both', 'all', 'all', null, 'Skills', 2, 'Money habits',
    'Need, want, and keeping a simple record.',
    'ज़रूरत, इच्छा, और सरल हिसाब।',
    $lesson$A need is food, water, school materials and medicine an adult approves. A want can wait. Write money in and money out for one week. The difference is what is left, not what you can borrow. This is not investment advice.$lesson$,
    $lesson$ज़रूरत भोजन, पानी, स्कूल की सामग्री और वह दवा है जिसे कोई बड़ा मंज़ूर करे। इच्छा रुक सकती है। एक हफ़्ते का आया और गया पैसा लिखो। फ़र्क़ वह है जो बचा, वह नहीं जो उधार ले सकते हो। यह निवेश की सलाह नहीं है।$lesson$
  ),
  (
    'node-skill-code', 'both', 'all', 'all', null, 'Skills', 3, 'What code is',
    'Code is a precise list of steps a computer follows.',
    'कोड उन सटीक कदमों की सूची है जिन्हें कंप्यूटर मानता है।',
    $lesson$A recipe is like a program: steps, in order, with no hidden guess. If the step says "add 2", you do not add 3. Computers do not understand "a little". Start by writing steps for sharpening a pencil. That is computational thinking, before any language.$lesson$,
    $lesson$रेसिपी प्रोग्राम जैसी है: क्रम में कदम, बिना छिपी अंदाज़ेबाज़ी के। अगर कदम कहे "2 जोड़ो", तो 3 नहीं जोड़ते। कंप्यूटर "थोड़ा सा" नहीं समझता। पहले पेंसिल छीलने के कदम लिखो। भाषा से पहले यही संगणकीय सोच है।$lesson$
  )
on conflict (id) do nothing;

insert into practice_questions (
  id, node_id, prompt_en, prompt_hi, options_json, answer_index,
  hint_en, hint_hi, explanation_en, explanation_hi
) values
  (
    'q-frac-1', 'node-c5-frac',
    'A roti is cut into 2 equal pieces. You eat 1. Which fraction did you eat?',
    'रोटी 2 बराबर टुकड़ों में कटी है। तुम 1 खाते हो। कौन सी भिन्न खाई?',
    '["1/3","1/2","2/2","1/4"]', 1,
    'The bottom number is how many equal pieces the roti was cut into.',
    'नीचे की संख्या उतनी है जितने बराबर टुकड़े कटे।',
    '2 equal pieces and 1 eaten is 1/2.',
    '2 बराबर टुकड़े और 1 खाया, यानी 1/2।'
  ),
  (
    'q-frac-2', 'node-c5-frac',
    'Which pair is the same amount, if the pieces are equal?',
    'बराबर टुकड़ों में कौन सा जोड़ा एक ही मात्रा है?',
    '["1/2 and 1/3","1/2 and 2/4","1/4 and 1/2","2/3 and 2/5"]', 1,
    'Multiply the top and bottom of 1/2 by 2.',
    '1/2 के ऊपर और नीचे दोनों को 2 से गुणा करो।',
    '1/2 = 2/4.',
    '1/2 = 2/4।'
  ),
  (
    'q-alg-1', 'node-c8-alg',
    'If 3x = 45, what is x?',
    'अगर 3x = 45, तो x क्या है?',
    '["12","15","48","135"]', 1,
    'Divide 45 by 3.',
    '45 को 3 से भाग दो।',
    '45 ÷ 3 = 15.',
    '45 ÷ 3 = 15।'
  ),
  (
    'q-force-1', 'node-c8-force',
    'Drawing water up with a rope is mainly which action?',
    'रस्सी से पानी ऊपर खींचना मुख्य रूप से कौन सी क्रिया है?',
    '["A pull","A colour","A fraction","A rhyme"]', 0,
    'Your hands draw the rope toward you.',
    'हाथ रस्सी को अपनी ओर खींचते हैं।',
    'Pulling the rope is a pull, which is a force.',
    'रस्सी खींचना खिंचाव है, और वह बल है।'
  ),
  (
    'q-quad-1', 'node-c10-quad',
    'Which is a solution of x^2 - 5x + 6 = 0?',
    'x^2 - 5x + 6 = 0 का एक हल कौन सा है?',
    '["1","2","4","6"]', 1,
    'Try 2: 4 - 10 + 6.',
    '2 रखो: 4 - 10 + 6।',
    '2^2 - 5·2 + 6 = 4 - 10 + 6 = 0. So 2 works. 3 also works.',
    '2^2 - 10 + 6 = 0। इसलिए 2 हल है। 3 भी हल है।'
  ),
  (
    'q-ukg-1', 'node-ukg-numbers',
    'How many stones are in a row of five?',
    'पाँच पत्थरों की पंक्ति में कितने पत्थर हैं?',
    '["3","4","5","8"]', 2,
    'Count each stone once.',
    'हर पत्थर एक बार गिनो।',
    'The row has 5 stones.',
    'पंक्ति में 5 पत्थर हैं।'
  ),
  (
    'q-safe-1', 'node-skill-safety',
    'A stranger in a chat asks for your home address. What should you do?',
    'चैट में अजनबी घर का पता माँगे तो क्या करो?',
    '["Send it","Send the school roll number","Do not send it. Tell a parent or teacher.","Share a password instead"]', 2,
    'Personal details are not for strangers.',
    'निजी बातें अजनबी के लिए नहीं।',
    'Stop and tell a trusted adult. Do not send the address.',
    'रुको और भरोसेमंद बड़े को बताओ। पता मत भेजो।'
  ),
  (
    'q-water-1', 'node-c5-water',
    'While soaping your hands, what saves water?',
    'हाथों पर साबुन लगाते समय पानी कैसे बचता है?',
    '["Leave the tap open","Close the tap","Pour the matki out","Water the road"]', 1,
    'The tap does not need to run while you soap.',
    'साबुन लगाते समय नल बहता रहना ज़रूरी नहीं।',
    'Close the tap, then open it to rinse.',
    'नल बंद करो, धोते समय खोलो।'
  )
on conflict (id) do nothing;
