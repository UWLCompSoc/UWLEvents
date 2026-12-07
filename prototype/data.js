/* Sample content for the UWL Events prototype. Every event, person, partner and number is illustrative. */
window.UWL = {
  types:{
    hackathon:{n:'Hackathon',c:'#0055A3',ic:'code',d:'Build something in a weekend, in a team, for prizes'},
    workshop:{n:'Workshop',c:'#00698a',ic:'tool',d:'Hands-on sessions to learn a skill in an afternoon'},
    bootcamp:{n:'Bootcamp',c:'#652E43',ic:'layers',d:'Multi-week courses with a certificate at the end'},
    talk:{n:'Talk & panel',c:'#3C3C3B',ic:'mic',d:'Hear from industry leaders, alumni and researchers'},
    careers:{n:'Careers',c:'#2c6e49',ic:'brief',d:'Fairs and networking with employers who hire UWL talent'},
    competition:{n:'Competition',c:'#8a4b00',ic:'trophy',d:'Pitch nights, CTFs and challenges judged by experts'},
    social:{n:'Social',c:'#5b3f8f',ic:'spark',d:'Meet people, join societies, have fun'}
  },
  societies:['Computing Society','Cyber Security Society','Women in Tech Society','Music Production Society'],
  schools:['School of Computing and Engineering','London College of Music','Claude Littner Business School','School of Human and Social Sciences','Careers & Enterprise','Students’ Union'],
  events:[
    {id:'hack27',cohost:'Computing Society',skills:['Teamwork','Prototyping','Pitching'],title:'UWL Hackathon 2027',type:'hackathon',host:'School of Computing and Engineering',start:'2027-03-20T09:00:00Z',end:'2027-03-21T17:00:00Z',venue:'Main building, St Mary’s Road, Ealing',mode:'In person',price:0,cap:250,approval:true,featured:true,status:'published',
      summary:'26 hours, five tracks, up to 250 builders from universities across the UK.',
      about:'Our flagship hackathon. Form a team, pick a track, build something real in 26 hours and pitch it to judges from industry and the university. Open to students from any university and recent graduates. Food, drinks, swag and mentors all weekend.',
      modules:{feedback:true,teams:true,submissions:true,judging:true,checkpoints:true,bounties:true,certificate:true,live:true,networking:true,quests:true,qa:true},
      agenda:[['Sat 09:00','Doors open & check-in'],['Sat 10:00','Opening ceremony'],['Sat 10:45','Hacking begins'],['Sat 14:00','Checkpoint 1: Idea'],['Sat 22:00','Checkpoint 2: Progress'],['Sun 12:00','Final submission'],['Sun 13:00','Expo & judging'],['Sun 16:00','Awards & closing']],
      speakers:['Dr Hannah Clarke','Marcus Reid','Aisha Bello','Oliver Grant'],judges:['Dr Hannah Clarke','Marcus Reid','Aisha Bello','Oliver Grant'],prize:'£9,000 in prizes',
      deadline:'2027-03-21T12:00:00Z',tracks:['health','fintech','green','creative','open'],bounties:['b1','b2','b3','b4','b5'],prizes:[['1st overall','£1,500'],['2nd overall','£750'],['3rd overall','£400'],['Each track','£500'],['Best first-time team','£250']],
      checkpoints:[{id:'cp1',n:'Idea',at:'2027-03-20T14:00:00Z',d:'Problem, idea and track'},{id:'cp2',n:'Progress',at:'2027-03-20T22:00:00Z',d:'Screenshot and what works'},{id:'cp3',n:'Final submission',at:'2027-03-21T12:00:00Z',d:'Repo, demo video, pitch'}],luma:'evt-uwlHack27'},
    {id:'ai-chat',skills:['AI','Python'],luma:'evt-uwlAIchat',title:'Build your first AI chatbot',type:'workshop',host:'School of Computing and Engineering',start:'2027-01-20T14:00:00Z',end:'2027-01-20T17:00:00Z',venue:'Room 2.04, Ealing',mode:'In person',price:0,cap:40,status:'published',
      summary:'Go from zero to a working chatbot in three hours. No experience needed.',
      about:'A beginner-friendly, laptop-on workshop. You will learn how large language models work at a high level, call a hosted AI model from a simple web page, and leave with a chatbot you built yourself. Great warm-up for the hackathon.',
      modules:{feedback:true,certificate:true,qa:true},agenda:[['14:00','How chatbots work'],['14:40','Set up and first API call'],['15:30','Break'],['15:45','Build your bot'],['16:45','Show and tell']],speakers:['Elena Petrova']},
    {id:'web-boot',skills:['Web development','JavaScript','Deployment'],luma:'evt-uwlWebBoot',title:'Web Development Bootcamp',type:'bootcamp',host:'School of Computing and Engineering',start:'2027-01-26T17:30:00Z',end:'2027-03-02T19:30:00Z',venue:'Online and Room 1.12',mode:'Hybrid',price:0,cap:30,approval:true,status:'published',
      summary:'Six Tuesday evenings. HTML to a deployed full-stack app, with a certificate.',
      about:'A six-week evening course for students who want to build for the web. Each week has a live session, a short assignment and mentor feedback. Complete five of six assignments to earn your certificate, which appears on your profile.',
      modules:{feedback:true,sessions:true,certificate:true},sessions:['HTML, CSS and how the web works','JavaScript essentials','Building with React','APIs and databases','Auth and deployment','Demo night'],speakers:['James Okoro','Sofia Rossi']},
    {id:'careers',skills:['Networking','Career readiness'],luma:'evt-uwlCareers',title:'Tech & Digital Careers Fair',type:'careers',host:'Careers & Enterprise',start:'2027-02-11T11:00:00Z',end:'2027-02-11T16:00:00Z',venue:'Atrium, Ealing',mode:'In person',price:0,cap:400,status:'published',
      summary:'Meet employers hiring for placements, internships and graduate roles.',
      about:'Over thirty employers from tech, media, finance and the public sector. Bring your CV, or upload it to your profile and opt in to share it with exhibitors before the day. CV clinics run all afternoon.',
      modules:{feedback:true,networking:true,qa:true},agenda:[['11:00','Doors open'],['12:00','CV clinic opens'],['13:00','Panel: landing your first role'],['16:00','Close']],speakers:['Ben Carter']},
    {id:'wit',skills:['Industry insight'],luma:'evt-uwlWIT',title:'Women in Tech: Breaking In',type:'talk',host:'School of Computing and Engineering',start:'2027-03-03T18:00:00Z',end:'2027-03-03T20:00:00Z',venue:'Lecture theatre 1 and online',mode:'Hybrid',price:0,cap:150,status:'published',
      summary:'An evening panel with women leading teams in engineering, design and data.',
      about:'Four speakers share how they got into tech, what they wish they had known, and how to stand out. Followed by networking and refreshments. Everyone is welcome.',
      modules:{feedback:true,qa:true,live:true},agenda:[['18:00','Welcome'],['18:10','Panel discussion'],['19:00','Audience Q&A'],['19:20','Networking']],speakers:['Aisha Bello','Nadia Rahman','Elena Petrova','Dr Hannah Clarke']},
    {id:'pitch',skills:['Pitching','Entrepreneurship'],title:'Startup Pitch Night',type:'competition',host:'Claude Littner Business School',start:'2027-04-22T18:00:00Z',end:'2027-04-22T21:00:00Z',venue:'Business school, Ealing',mode:'In person',price:0,cap:120,approval:true,status:'published',
      summary:'Pitch your startup idea to investors and founders. £2,000 to the winner.',
      about:'Teams submit a one-page summary and a two-minute video. Judges shortlist six teams to pitch live on the night. Audience tickets are open to everyone.',
      modules:{feedback:true,teams:true,submissions:true,judging:true},agenda:[['18:00','Doors'],['18:30','Pitches'],['20:00','Judges deliberate'],['20:30','Winner announced']],speakers:['Ben Carter','Aisha Bello'],judges:['Ben Carter','Aisha Bello','Oliver Grant'],prize:'£2,000 prize',deadline:'2027-04-15T23:00:00Z',prizes:[['Winner','£2,000'],['Runner-up','£500'],["Audience favourite",'£250']],luma:'evt-uwlPitch'},
    {id:'ctf',skills:['Security','Problem solving'],luma:'evt-uwlCTF',title:'Cyber Security Capture the Flag',type:'competition',host:'School of Computing and Engineering',start:'2027-05-08T10:00:00Z',end:'2027-05-08T18:00:00Z',venue:'Online',mode:'Online',price:0,cap:300,status:'published',
      summary:'Eight hours of puzzles in web security, cryptography and forensics.',
      about:'Teams of up to three solve security challenges for points. Beginner-friendly challenges unlock first. Runs online, with a watch party in Room 2.04.',
      modules:{feedback:true,teams:true},agenda:[['10:00','Challenges open'],['14:00','Hint drop'],['18:00','Scoreboard freezes']],speakers:[]},
    {id:'lcm-jam',skills:['Audio','Creative coding'],title:'Music Tech Jam',type:'hackathon',host:'London College of Music',start:'2027-06-12T10:00:00Z',end:'2027-06-12T20:00:00Z',venue:'London College of Music studios',mode:'In person',price:0,cap:60,status:'published',
      summary:'A one-day jam to build instruments, audio tools and performances.',
      about:'Musicians, producers and coders team up to make something you can hear. Studio kit provided. Ends with a live showcase in the evening.',
      modules:{feedback:true,teams:true,submissions:true,judging:true},agenda:[['10:00','Kick-off'],['10:30','Jam'],['17:00','Showcase'],['19:30','Awards']],speakers:['Nadia Rahman'],judges:['Nadia Rahman','Marcus Reid'],prize:'Studio time and gear',deadline:'2027-06-12T17:00:00Z',tracks:['creative'],prizes:[['Best performance','A day in the LCM studios'],['Best instrument','Audio interface'],['Crowd favourite','Headphones']],luma:'evt-uwlJam'},
    {id:'freshers',skills:['Networking'],luma:'evt-uwlFreshers',title:'Freshers’ Code Social',type:'social',host:'Students’ Union',start:'2026-10-01T18:00:00Z',end:'2026-10-01T21:00:00Z',venue:'Students’ Union bar',mode:'In person',price:0,cap:120,status:'published',
      summary:'Pizza, games and meeting the tech societies.',about:'The start-of-year social for anyone into tech, games or making things.',modules:{feedback:true},agenda:[],speakers:[]},
    {id:'git',skills:['Version control','Collaboration'],luma:'evt-uwlGit',title:'Intro to Git and GitHub',type:'workshop',host:'School of Computing and Engineering',start:'2026-11-12T14:00:00Z',end:'2026-11-12T16:00:00Z',venue:'Room 2.04, Ealing',mode:'In person',price:0,cap:40,status:'published',
      summary:'Version control without the fear.',about:'Commits, branches, pull requests and how to work as a team on code.',modules:{feedback:true,certificate:true},agenda:[],speakers:['James Okoro']},
    {id:'gamejam',skills:['Game development'],title:'Summer Game Jam',type:'hackathon',host:'School of Computing and Engineering',start:'2027-07-10T10:00:00Z',end:'2027-07-11T16:00:00Z',venue:'Ealing campus',mode:'In person',price:0,cap:80,status:'draft',
      summary:'48 hours to make a game on a secret theme.',about:'Draft: details to be confirmed.',modules:{teams:true,submissions:true,judging:true},agenda:[],speakers:[],judges:[]}
  ],
  people:{
    'Dr Hannah Clarke':'Senior Lecturer, Computing · UWL','Marcus Reid':'Engineering Manager · Northwind Cloud','Aisha Bello':'Founder · Brentford Labs','Oliver Grant':'Head of Data · Acton Analytics',
    'Elena Petrova':'ML Engineer · Acton Analytics','James Okoro':'Frontend Engineer · UWL alumnus','Sofia Rossi':'Backend Engineer · Northwind Cloud','Ben Carter':'Partner · Brentford Labs','Nadia Rahman':'Design Lead · Hanwell Studio'
  },
  employers:[
    {n:'Northwind Cloud',c:'#0055A3',booth:'A1',roles:['Graduate software engineer','Cloud internship (summer)']},
    {n:'Brentford Labs',c:'#652E43',booth:'A2',roles:['Product placement year','Startup internship']},
    {n:'Acton Analytics',c:'#2f6f8f',booth:'B1',roles:['Data analyst graduate','Data science internship']},
    {n:'Hanwell Studio',c:'#3C3C3B',booth:'B2',roles:['Junior UX designer','Design internship']},
    {n:'Greenway Energy',c:'#2c6e49',booth:'C1',roles:['Sustainability analyst','Engineering placement']},
    {n:'Ealing Council Digital',c:'#5b3f8f',booth:'C2',roles:['Digital apprentice','Web developer']}
  ],
  slots:['12:00','12:15','12:30','12:45','13:30','13:45','14:00','14:15','14:30','15:00','15:15','15:30'],
  quests:[
    {id:'q1',n:'Check in at the door',p:20,auto:'checkin'},
    {id:'q2',n:'Join or create a team',p:20,auto:'team'},
    {id:'q3',n:'Submit Checkpoint 1',p:30,auto:'cp1'},
    {id:'q4',n:'Visit 3 partner booths',p:30,booths:3},
    {id:'q5',n:'Ask a question in Live Q&A',p:10,auto:'qa'},
    {id:'q6',n:'Submit your project',p:50,auto:'submit'},
    {id:'q7',n:'Vote for People\u2019s choice',p:10,auto:'vote'},
    {id:'q8',n:'Rate the event afterwards',p:10,auto:'rate'}
  ],
  partners:[{n:'Northwind Cloud',c:'#0055A3'},{n:'Brentford Labs',c:'#652E43'},{n:'Acton Analytics',c:'#2f6f8f'},{n:'Hanwell Studio',c:'#3C3C3B'},{n:'Greenway Energy',c:'#2c6e49'}],
  tracks:[
    {id:'health',n:'Health & wellbeing',c:'#652E43'},{id:'fintech',n:'Fintech & careers',c:'#0055A3'},{id:'green',n:'Sustainable cities',c:'#2c6e49'},{id:'creative',n:'Creative tech & music',c:'#2f6f8f'},{id:'open',n:'Open innovation',c:'#04223F'}
  ],
  bounties:[
    {id:'b1',sp:'Northwind Cloud',t:'Best use of cloud AI',pool:1000},{id:'b2',sp:'Brentford Labs',t:'Student finance tools',pool:750},{id:'b3',sp:'Acton Analytics',t:'Open data for West London',pool:500},{id:'b4',sp:'Hanwell Studio',t:'Best audio or music hack',pool:500},{id:'b5',sp:'Greenway Energy',t:'Campus carbon challenge',pool:500}
  ],
  skills:['Frontend','Backend','Mobile','AI/ML','Design','Data','Security','Audio','Business','Pitching'],
  unis:['University of West London','Brunel University London',"King's College London",'University of Westminster','Royal Holloway','University of Warwick','Imperial College London','Middlesex University'],
  courses:['BSc Computer Science','BSc Software Engineering','BSc Cyber Security','BA Music Technology','BSc Data Science','BA Business Management','BSc Games Development','MSc Artificial Intelligence'],
  firsts:['Amara','Daniel','Priya','Tomasz','Leila','Jordan','Mei','Kwame','Chloe','Arjun','Fatima','Lucas','Zara','Ethan','Yusuf','Grace','Ivan','Sana','Noah','Ama','Ryan','Hana','Omar','Ella','Kofi','Maya','Adam','Sofia','Rohan','Layla'],
  lasts:['Okafor','Mensah','Shah','Nowak','Haddad','Blake','Lin','Asante','Evans','Patel','Khan','Silva','Ahmed','Wright','Ali','Chen','Kowalski','Iqbal','Brown','Owusu','Murphy','Sato','Farah','Hughes','Adeyemi','Novak']
};
