// Seed script — populates the library database with sample books and students
// Run: npm run seed

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { BookModel, StudentModel } = require('../models/database');

const sampleBooks = [
  // Computer Science
  {
    title: 'Introduction to Algorithms',
    author: 'Thomas H. Cormen',
    isbn: '978-0262033848',
    subject: 'Computer Science',
    category: 'Algorithms & Data Structures',
    description: 'Comprehensive introduction to algorithms, data structures, and computational theory.',
    tags: ['algorithms', 'data structures', 'computer science', 'programming'],
    totalCopies: 5,
    availableCopies: 3,
    year: 2022,
    edition: '4th',
    level: 'intermediate',
    rating: 4.8,
    borrowedCount: 47,
  },
  {
    title: 'Clean Code',
    author: 'Robert C. Martin',
    isbn: '978-0132350884',
    subject: 'Computer Science',
    category: 'Software Engineering',
    description: 'A handbook of agile software craftsmanship for writing clean, maintainable code.',
    tags: ['clean code', 'software engineering', 'best practices', 'programming'],
    totalCopies: 4,
    availableCopies: 1,
    year: 2008,
    edition: '1st',
    level: 'intermediate',
    rating: 4.7,
    borrowedCount: 62,
  },
  {
    title: 'Artificial Intelligence: A Modern Approach',
    author: 'Stuart Russell & Peter Norvig',
    isbn: '978-0137903955',
    subject: 'Artificial Intelligence',
    category: 'AI & Machine Learning',
    description: 'The most comprehensive and authoritative overview of AI theory and practice.',
    tags: ['artificial intelligence', 'machine learning', 'AI', 'deep learning'],
    totalCopies: 6,
    availableCopies: 4,
    year: 2021,
    edition: '4th',
    level: 'advanced',
    rating: 4.9,
    borrowedCount: 55,
  },
  {
    title: 'Deep Learning',
    author: 'Ian Goodfellow, Yoshua Bengio, Aaron Courville',
    isbn: '978-0262035613',
    subject: 'Artificial Intelligence',
    category: 'AI & Machine Learning',
    description: 'Comprehensive resource covering deep learning techniques, architectures and applications.',
    tags: ['deep learning', 'neural networks', 'machine learning', 'AI'],
    totalCopies: 3,
    availableCopies: 0,
    year: 2016,
    edition: '1st',
    level: 'advanced',
    rating: 4.7,
    borrowedCount: 78,
  },
  {
    title: 'Python Crash Course',
    author: 'Eric Matthes',
    isbn: '978-1718502703',
    subject: 'Computer Science',
    category: 'Programming Languages',
    description: 'A hands-on, project-based introduction to programming with Python.',
    tags: ['python', 'programming', 'beginner', 'projects'],
    totalCopies: 8,
    availableCopies: 5,
    year: 2023,
    edition: '3rd',
    level: 'beginner',
    rating: 4.6,
    borrowedCount: 89,
  },
  {
    title: 'Database System Concepts',
    author: 'Abraham Silberschatz',
    isbn: '978-1260515046',
    subject: 'Computer Science',
    category: 'Databases',
    description: 'Comprehensive introduction to database design, SQL, and database management systems.',
    tags: ['database', 'SQL', 'DBMS', 'data management'],
    totalCopies: 5,
    availableCopies: 2,
    year: 2020,
    edition: '7th',
    level: 'intermediate',
    rating: 4.5,
    borrowedCount: 43,
  },
  {
    title: 'Computer Networks',
    author: 'Andrew S. Tanenbaum',
    isbn: '978-0132126953',
    subject: 'Computer Science',
    category: 'Networking',
    description: 'Complete guide to computer networking fundamentals, protocols, and architectures.',
    tags: ['networking', 'TCP/IP', 'protocols', 'internet'],
    totalCopies: 4,
    availableCopies: 3,
    year: 2021,
    edition: '6th',
    level: 'intermediate',
    rating: 4.4,
    borrowedCount: 38,
  },
  // Mathematics
  {
    title: 'Calculus: Early Transcendentals',
    author: 'James Stewart',
    isbn: '978-1285741550',
    subject: 'Mathematics',
    category: 'Calculus',
    description: 'Classic calculus textbook covering single and multi-variable calculus with applications.',
    tags: ['calculus', 'mathematics', 'derivatives', 'integrals'],
    totalCopies: 10,
    availableCopies: 7,
    year: 2015,
    edition: '8th',
    level: 'intermediate',
    rating: 4.3,
    borrowedCount: 92,
  },
  {
    title: 'Linear Algebra and Its Applications',
    author: 'Gilbert Strang',
    isbn: '978-0030105678',
    subject: 'Mathematics',
    category: 'Linear Algebra',
    description: 'Clear introduction to linear algebra with geometric and applications-based approach.',
    tags: ['linear algebra', 'matrices', 'vectors', 'mathematics'],
    totalCopies: 6,
    availableCopies: 4,
    year: 2016,
    edition: '5th',
    level: 'intermediate',
    rating: 4.7,
    borrowedCount: 67,
  },
  {
    title: 'Probability and Statistics for Engineers and Scientists',
    author: 'Walpole, Myers & Myers',
    isbn: '978-0134115856',
    subject: 'Mathematics',
    category: 'Statistics & Probability',
    description: 'Bridge between probability theory and real-world engineering applications.',
    tags: ['probability', 'statistics', 'engineering math', 'data analysis'],
    totalCopies: 5,
    availableCopies: 3,
    year: 2016,
    edition: '9th',
    level: 'intermediate',
    rating: 4.2,
    borrowedCount: 51,
  },
  // Physics
  {
    title: 'University Physics with Modern Physics',
    author: 'Young & Freedman',
    isbn: '978-0135159552',
    subject: 'Physics',
    category: 'General Physics',
    description: 'Comprehensive university-level physics textbook with modern physics concepts.',
    tags: ['physics', 'mechanics', 'thermodynamics', 'electromagnetism'],
    totalCopies: 8,
    availableCopies: 5,
    year: 2019,
    edition: '15th',
    level: 'intermediate',
    rating: 4.4,
    borrowedCount: 74,
  },
  // Data Science
  {
    title: 'Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow',
    author: 'Aurélien Géron',
    isbn: '978-1098125974',
    subject: 'Data Science',
    category: 'Machine Learning',
    description: 'Practical guide to building intelligent systems using modern ML frameworks.',
    tags: ['machine learning', 'scikit-learn', 'tensorflow', 'keras', 'data science'],
    totalCopies: 4,
    availableCopies: 2,
    year: 2022,
    edition: '3rd',
    level: 'intermediate',
    rating: 4.8,
    borrowedCount: 66,
  },
  {
    title: 'The Elements of Statistical Learning',
    author: 'Hastie, Tibshirani & Friedman',
    isbn: '978-0387848570',
    subject: 'Data Science',
    category: 'Statistics & ML',
    description: 'Mathematical foundations of machine learning and statistical prediction methods.',
    tags: ['statistical learning', 'machine learning', 'data mining', 'statistics'],
    totalCopies: 3,
    availableCopies: 1,
    year: 2016,
    edition: '2nd',
    level: 'advanced',
    rating: 4.6,
    borrowedCount: 44,
  },
  // Business / Economics
  {
    title: 'Principles of Economics',
    author: 'N. Gregory Mankiw',
    isbn: '978-0357038314',
    subject: 'Economics',
    category: 'Microeconomics / Macroeconomics',
    description: 'Clear, student-friendly introduction to economic principles and real-world applications.',
    tags: ['economics', 'microeconomics', 'macroeconomics', 'business'],
    totalCopies: 7,
    availableCopies: 5,
    year: 2020,
    edition: '9th',
    level: 'beginner',
    rating: 4.3,
    borrowedCount: 82,
  },
  {
    title: 'The Lean Startup',
    author: 'Eric Ries',
    isbn: '978-0307887894',
    subject: 'Business',
    category: 'Entrepreneurship',
    description: 'Revolutionary approach to building startups through continuous innovation and learning.',
    tags: ['startup', 'entrepreneurship', 'business', 'agile', 'innovation'],
    totalCopies: 3,
    availableCopies: 2,
    year: 2011,
    edition: '1st',
    level: 'beginner',
    rating: 4.5,
    borrowedCount: 59,
  },
  // Additional Edition Fixture (Feature 4: Edition & Alternative Finder)
  {
    title: 'Introduction to Algorithms',
    author: 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein',
    isbn: '978-0262033848-3E',
    workId: 'work-clrs',
    subject: 'Computer Science',
    category: 'Algorithms & Data Structures',
    description: '3rd Edition of the classic algorithms textbook. Covers sorting, graph algorithms, dynamic programming, and NP-completeness.',
    tags: ['algorithms', 'data structures', 'computer science', 'dynamic programming'],
    totalCopies: 3,
    availableCopies: 2,
    year: 2009,
    edition: '3rd',
    level: 'intermediate',
    rating: 4.8,
    borrowedCount: 85,
    exercisesInfo: '3rd Edition has 957 exercises; 4th Edition adds new chapters on bipartite matching and machine learning.',
    formats: [
      { format: 'standard_print', accessibility: { screenReaderFriendly: false, hasAltText: null, adjustableText: false, audioNarration: false, captionsOrTranscript: null, notes: 'Standard print hardcover' } },
      { format: 'large_print', accessibility: { screenReaderFriendly: false, hasAltText: null, adjustableText: false, audioNarration: false, captionsOrTranscript: null, notes: '16pt large print edition' } },
    ],
    chapters: [
      { chapterNumber: 1, title: 'The Role of Algorithms in Computing', topics: ['algorithms', 'efficiency', 'complexity'], pageRange: '5-14', sourceReference: 'Demo TOC (CLRS 3e)', edition: '3rd' },
      { chapterNumber: 15, title: 'Dynamic Programming', topics: ['dynamic programming', 'memoization', 'rod cutting', 'LCS'], pageRange: '359-413', sourceReference: 'Demo TOC (CLRS 3e)', edition: '3rd' },
      { chapterNumber: 22, title: 'Elementary Graph Algorithms', topics: ['graphs', 'BFS', 'DFS', 'topological sort'], pageRange: '589-623', sourceReference: 'Demo TOC (CLRS 3e)', edition: '3rd' },
    ],
  },
  // Related Substitute Fixture for Deep Learning (unavailable)
  {
    title: 'Neural Networks and Deep Learning',
    author: 'Michael Nielsen',
    isbn: '978-0999999991',
    workId: 'work-nndl',
    subject: 'Artificial Intelligence',
    category: 'AI & Machine Learning',
    description: 'Accessible, intuition-first introduction to neural networks, backpropagation, and deep learning architectures.',
    tags: ['deep learning', 'neural networks', 'backpropagation', 'machine learning', 'AI'],
    totalCopies: 4,
    availableCopies: 3,
    year: 2019,
    edition: '1st',
    level: 'intermediate',
    rating: 4.8,
    borrowedCount: 41,
    exercisesInfo: 'Includes interactive Python code exercises; fewer mathematical proofs than Goodfellow et al.',
    formats: [
      { format: 'accessible_ebook', accessibility: { screenReaderFriendly: true, hasAltText: true, adjustableText: true, audioNarration: false, captionsOrTranscript: null, notes: 'WCAG 2.1 AA compliant HTML/EPUB with MathJax' } },
      { format: 'audiobook', accessibility: { screenReaderFriendly: null, hasAltText: null, adjustableText: null, audioNarration: true, captionsOrTranscript: true, notes: 'Human-narrated audio with full transcript' } },
    ],
    chapters: [
      { chapterNumber: 1, title: 'Using neural nets to recognize handwritten digits', topics: ['perceptrons', 'sigmoid neurons', 'gradient descent'], pageRange: '1-35', sourceReference: 'Demo TOC (NNDL)', edition: '1st' },
      { chapterNumber: 2, title: 'How the backpropagation algorithm works', topics: ['backpropagation', 'chain rule', 'matrix multiplication'], pageRange: '36-62', sourceReference: 'Demo TOC (NNDL)', edition: '1st' },
      { chapterNumber: 6, title: 'Deep learning', topics: ['convolutional neural networks', 'CNNs', 'deep learning'], pageRange: '150-198', sourceReference: 'Demo TOC (NNDL)', edition: '1st' },
    ],
  },
];

// Enrich key existing books with chapters, formats, and workId
const enrichmentsByTitle = {
  'Introduction to Algorithms': {
    workId: 'work-clrs',
    exercisesInfo: '4th Edition includes updated pseudocode and 140+ new exercises.',
    formats: [
      { format: 'standard_print', accessibility: { screenReaderFriendly: false, hasAltText: null, adjustableText: false, audioNarration: false, captionsOrTranscript: null, notes: 'Standard print' } },
      { format: 'accessible_ebook', accessibility: { screenReaderFriendly: true, hasAltText: true, adjustableText: true, audioNarration: false, captionsOrTranscript: null, notes: 'Tagged PDF / EPUB3' } },
    ],
    chapters: [
      { chapterNumber: 1, title: 'The Role of Algorithms in Computing', topics: ['algorithms', 'computing'], pageRange: '5-15', sourceReference: 'Demo TOC (CLRS 4e)', edition: '4th' },
      { chapterNumber: 4, title: 'Divide-and-Conquer', topics: ['divide and conquer', 'recurrences', 'master theorem'], pageRange: '76-125', sourceReference: 'Demo TOC (CLRS 4e)', edition: '4th' },
      { chapterNumber: 14, title: 'Dynamic Programming', topics: ['dynamic programming', 'optimal substructure', 'memoization'], pageRange: '362-415', sourceReference: 'Demo TOC (CLRS 4e)', edition: '4th' },
    ],
  },
  'Deep Learning': {
    workId: 'work-dl-goodfellow',
    formats: [
      { format: 'standard_print', accessibility: { screenReaderFriendly: false, hasAltText: null, adjustableText: false, audioNarration: false, captionsOrTranscript: null, notes: 'Standard print' } },
      { format: 'large_print', accessibility: { screenReaderFriendly: false, hasAltText: null, adjustableText: false, audioNarration: false, captionsOrTranscript: null, notes: 'Large print edition' } },
    ],
    chapters: [
      { chapterNumber: 6, title: 'Deep Feedforward Networks', topics: ['backpropagation', 'gradient-based learning', 'hidden units'], pageRange: '164-223', sourceReference: 'Demo TOC (Goodfellow)', edition: '1st' },
      { chapterNumber: 9, title: 'Convolutional Networks', topics: ['convolution', 'pooling', 'CNNs', 'deep learning'], pageRange: '326-366', sourceReference: 'Demo TOC (Goodfellow)', edition: '1st' },
    ],
  },
  'Clean Code': {
    workId: 'work-clean-code',
    formats: [
      { format: 'standard_print', accessibility: { screenReaderFriendly: false, hasAltText: null, adjustableText: false, audioNarration: false, captionsOrTranscript: null, notes: 'Standard print' } },
      { format: 'audiobook', accessibility: { screenReaderFriendly: null, hasAltText: null, adjustableText: null, audioNarration: true, captionsOrTranscript: false, notes: 'Audio edition; no PDF transcript' } },
    ],
    chapters: [
      { chapterNumber: 2, title: 'Meaningful Names', topics: ['naming', 'readability', 'clean code'], pageRange: '17-30', sourceReference: 'Demo TOC (Clean Code)', edition: '1st' },
      { chapterNumber: 3, title: 'Functions', topics: ['functions', 'refactoring', 'single responsibility'], pageRange: '31-52', sourceReference: 'Demo TOC (Clean Code)', edition: '1st' },
    ],
  },
};

const sampleStudents = [
  {
    name: 'Alex Johnson',
    email: 'alex.johnson@university.edu',
    studentId: 'STU001',
    role: 'student',
    major: 'Computer Science',
    year: 3,
    currentCourses: ['Algorithms', 'Database Systems', 'Operating Systems'],
    interests: ['machine learning', 'web development', 'algorithms'],
    preferences: { preferredFormats: ['accessible_ebook'], strictFormatFilter: false, accessibilityNeeds: ['screen_reader'] },
  },
  {
    name: 'Maria Garcia',
    email: 'maria.garcia@university.edu',
    studentId: 'STU002',
    role: 'student',
    major: 'Data Science',
    year: 2,
    currentCourses: ['Introduction to ML', 'Statistics', 'Python Programming'],
    interests: ['data analysis', 'deep learning', 'visualization'],
    preferences: { preferredFormats: ['audiobook'], strictFormatFilter: false, accessibilityNeeds: ['audio_narration'] },
  },
  {
    name: 'James Chen',
    email: 'james.chen@university.edu',
    studentId: 'STU003',
    role: 'student',
    major: 'Physics',
    year: 1,
    currentCourses: ['Mechanics', 'Calculus I', 'Introduction to Programming'],
    interests: ['quantum physics', 'mathematics', 'simulations'],
    preferences: { preferredFormats: ['standard_print'], strictFormatFilter: false, accessibilityNeeds: [] },
  },
  {
    name: 'Dr. Elena Vance',
    email: 'elena.vance@university.edu',
    studentId: 'LIB001',
    role: 'librarian',
    major: 'Library & Information Science',
    year: 0,
    currentCourses: [],
    interests: ['collection development', 'accessibility'],
    preferences: { preferredFormats: [], strictFormatFilter: false, accessibilityNeeds: [] },
  },
];

async function seed() {
  console.log('🌱 Seeding Library AI Agent SQLite database...\n');

  const { getDb, WaitlistModel } = require('../models/database');
  const conn = getDb();
  conn.exec('DELETE FROM books; DELETE FROM students; DELETE FROM reservations; DELETE FROM waitlists; DELETE FROM notifications; DELETE FROM reading_plans; DELETE FROM chat_history;');

  console.log('📚 Adding books...');
  const createdBooks = [];
  sampleBooks.forEach(book => {
    const enrichment = (!book.chapters && enrichmentsByTitle[book.title]) ? enrichmentsByTitle[book.title] : {};
    const created = BookModel.create({ ...book, ...enrichment });
    createdBooks.push(created);
    console.log(`   ✅ "${created.title}" (${created.edition || '1st'} ed.)`);
  });

  console.log('\n👩‍🎓 Adding sample students & librarian...');
  const createdStudents = [];
  sampleStudents.forEach(student => {
    const created = StudentModel.create(student);
    createdStudents.push(created);
    console.log(`   ✅ ${created.name} (${created.role})`);
  });

  // Seed at least two students on the waitlist for Deep Learning (unavailable)
  const dlBook = createdBooks.find(b => b.title === 'Deep Learning' && b.availableCopies === 0);
  if (dlBook && createdStudents.length >= 3) {
    const { ReservationModel } = require('../models/database');
    ReservationModel.create({
      studentId: createdStudents[2].id,
      bookId: dlBook.id,
      bookTitle: dlBook.title,
      studentName: createdStudents[2].name,
    });
    WaitlistModel.add({ studentId: createdStudents[0].id, bookId: dlBook.id, studentName: createdStudents[0].name, bookTitle: dlBook.title });
    WaitlistModel.add({ studentId: createdStudents[1].id, bookId: dlBook.id, studentName: createdStudents[1].name, bookTitle: dlBook.title });
    console.log(`\n📋 Seeded 1 demo reservation (James Chen) & 2 students onto waitlist for "${dlBook.title}"`);
  }

  console.log(`\n✨ Seeding complete!`);
  console.log(`   📖 ${createdBooks.length} books added`);
  console.log(`   🎓 ${createdStudents.length} users added`);
  console.log('\nRun "npm run dev" to start the server.\n');
}

seed().catch(console.error);
