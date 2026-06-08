// ============================================
// PASTE YOUR 2 KEYS HERE ONLY
// ============================================
var SUPABASE_URL = 'PASTE_YOUR_SUPABASE_URL_HERE'
var SUPABASE_KEY = 'PASTE_YOUR_SUPABASE_ANON_KEY_HERE'
// ============================================
// DO NOT CHANGE ANYTHING BELOW
// ============================================

var db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY)

async function checkAuth() {
  var result = await db.auth.getSession()
  if (!result.data.session) {
    window.location.href = 'login.html'
    return null
  }
  return result.data.session
}

async function doLogout() {
  await db.auth.signOut()
  window.location.href = 'login.html'
}

// ============================================
// PURE JS AI ENGINE — NO API NEEDED
// ============================================

// Generate smart summary from text
function generateSummary(text) {
  var sentences = text.match(/[^.!?]+[.!?]+/g) || []
  if (sentences.length === 0) return 'Could not generate summary from this PDF.'

  var stopWords = ['the','a','an','is','are','was','were','be','been','have','has',
    'had','do','does','did','will','would','could','should','may','might','of','in',
    'on','at','to','for','with','by','from','it','its','this','that','and','or',
    'but','if','as','i','we','you','he','she','they','them','their','our','your']

  // Word frequency map
  var wordFreq = {}
  var words = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/)
  words.forEach(function(word) {
    if (word.length > 3 && stopWords.indexOf(word) === -1) {
      wordFreq[word] = (wordFreq[word] || 0) + 1
    }
  })

  // Score sentences
  var scored = sentences.map(function(sentence) {
    var sWords = sentence.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/)
    var score = 0
    sWords.forEach(function(w) { if (wordFreq[w]) score += wordFreq[w] })
    return { text: sentence.trim(), score: score / Math.max(sWords.length, 1) }
  })

  // Top 6 sentences in original order
  var threshold = scored.slice().sort(function(a, b) { return b.score - a.score })[5]
  var topSentences = threshold ? scored.filter(function(s) { return s.score >= threshold.score }).slice(0, 6) : scored.slice(0, 6)

  // Top 10 keywords
  var keywords = Object.entries(wordFreq)
    .sort(function(a, b) { return b[1] - a[1] })
    .slice(0, 10)
    .map(function(e) { return e[0] })

  var summary = '📋 SUMMARY\n\n'
  topSentences.forEach(function(s) { summary += '• ' + s.text + '\n\n' })
  summary += '\n🔑 KEY TERMS:  ' + keywords.join('  ·  ')
  return summary
}

// Generate MCQ quiz from text — pure JS
function generateQuiz(text) {
  var sentences = text.match(/[^.!?]+[.!?]+/g) || []
  sentences = sentences.filter(function(s) { return s.trim().split(' ').length > 6 })

  var stopWords = ['the','a','an','is','are','was','were','be','been','have','has',
    'had','do','does','will','would','could','should','of','in','on','at','to',
    'for','with','by','from','it','its','this','that','and','or','but','if']

  // Extract key terms
  var wordFreq = {}
  var words = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/)
  words.forEach(function(word) {
    if (word.length > 4 && stopWords.indexOf(word) === -1) {
      wordFreq[word] = (wordFreq[word] || 0) + 1
    }
  })
  var keyTerms = Object.entries(wordFreq)
    .sort(function(a, b) { return b[1] - a[1] })
    .slice(0, 30)
    .map(function(e) { return e[0] })

  var questions = []

  // Strategy 1: Fill-in-the-blank from important sentences
  for (var i = 0; i < sentences.length && questions.length < 5; i++) {
    var sentence = sentences[i].trim()
    var sWords   = sentence.replace(/[^a-zA-Z\s]/g, '').split(/\s+/)

    // Find a keyword in this sentence to blank out
    var blankWord = null
    var blankIdx  = -1
    for (var j = 0; j < sWords.length; j++) {
      var w = sWords[j].toLowerCase()
      if (w.length > 4 && stopWords.indexOf(w) === -1 && wordFreq[w] && wordFreq[w] >= 2) {
        blankWord = sWords[j]
        blankIdx  = j
        break
      }
    }
    if (!blankWord) continue

    // Create question
    var question = sentence.replace(new RegExp('\\b' + blankWord + '\\b', 'i'), '_____')

    // Create wrong options from other key terms
    var wrongOptions = keyTerms
      .filter(function(t) { return t.toLowerCase() !== blankWord.toLowerCase() })
      .slice(0, 3)

    if (wrongOptions.length < 3) continue

    // Shuffle options
    var options = [blankWord.toLowerCase(), wrongOptions[0], wrongOptions[1], wrongOptions[2]]
    var correctIdx = 0
    // Fisher-Yates shuffle
    for (var k = options.length - 1; k > 0; k--) {
      var r = Math.floor(Math.random() * (k + 1))
      var tmp = options[k]; options[k] = options[r]; options[r] = tmp
      if (r === 0 || k === 0) {
        correctIdx = options.indexOf(blankWord.toLowerCase())
      }
    }
    correctIdx = options.indexOf(blankWord.toLowerCase())

    questions.push({
      question: 'Complete the sentence: "' + question + '"',
      options:  options,
      correct:  correctIdx
    })
  }

  // Strategy 2: Concept questions if we need more
  var conceptQuestions = [
    {
      question: 'Which of the following is one of the most frequently discussed topics in this material?',
      options:  keyTerms.slice(0, 4),
      correct:  0
    },
    {
      question: 'Which term appears most prominently in these notes?',
      options:  [keyTerms[0], keyTerms[4]||'concept', keyTerms[5]||'theory', keyTerms[6]||'method'],
      correct:  0
    },
    {
      question: 'Which of these is a key term from the notes?',
      options:  [keyTerms[1]||'term', 'elephant', 'television', 'furniture'],
      correct:  0
    }
  ]

  while (questions.length < 5 && conceptQuestions.length > 0) {
    questions.push(conceptQuestions.shift())
  }

  return questions.slice(0, 5)
}

// Smart chat response — searches through note text
function generateChatResponse(question, noteContent, noteTitle) {
  var q = question.toLowerCase().trim()

  // Find relevant sentences from note
  var sentences = noteContent.match(/[^.!?]+[.!?]+/g) || []
  var qWords = q.replace(/[^a-z\s]/g, '').split(/\s+/).filter(function(w) { return w.length > 3 })

  // Score sentences by question word matches
  var scored = sentences.map(function(sentence) {
    var sl = sentence.toLowerCase()
    var score = 0
    qWords.forEach(function(w) { if (sl.indexOf(w) !== -1) score++ })
    return { text: sentence.trim(), score: score }
  }).filter(function(s) { return s.score > 0 })
    .sort(function(a, b) { return b.score - a.score })

  // Greeting
  if (q.match(/^(hi|hello|hey|how are|what's up)/)) {
    return "Hello! 👋 I'm your study assistant for **" + noteTitle + "**. Ask me anything about your notes and I'll help you!"
  }

  // Summary request
  if (q.match(/summar|overview|brief|main point|key point|what is this about/)) {
    var keyTerms = []
    var wordFreq = {}
    noteContent.toLowerCase().replace(/[^a-z\s]/g,'').split(/\s+/).forEach(function(w) {
      if (w.length > 4) wordFreq[w] = (wordFreq[w]||0)+1
    })
    keyTerms = Object.entries(wordFreq).sort(function(a,b){return b[1]-a[1]}).slice(0,6).map(function(e){return e[0]})
    return "📋 Here's a quick overview of **" + noteTitle + "**:\n\n" +
      (scored.slice(0,3).map(function(s){return '• '+s.text}).join('\n\n') || 'This document covers: ' + keyTerms.join(', ')) +
      "\n\nKey topics include: " + keyTerms.join(', ') + '.'
  }

  // Definition request
  if (q.match(/what is|what are|define|meaning|explain/)) {
    if (scored.length > 0) {
      return "Based on your notes:\n\n" +
        scored.slice(0, 3).map(function(s) { return '• ' + s.text }).join('\n\n') +
        "\n\nI hope that helps! Ask more questions if needed."
    }
  }

  // How/why question
  if (q.match(/how|why|when|where|who/)) {
    if (scored.length > 0) {
      return "Here's what your notes say about that:\n\n" +
        scored.slice(0, 3).map(function(s) { return s.text }).join(' ') +
        "\n\nNeed more details? Try asking in a different way!"
    }
  }

  // General match found
  if (scored.length > 0) {
    return "Here's the most relevant part from your notes:\n\n" +
      scored.slice(0, 3).map(function(s) { return '• ' + s.text }).join('\n\n') +
      "\n\nDoes that answer your question?"
  }

  // No match
  return "I couldn't find specific information about \"" + question + "\" in your notes on **" + noteTitle + "**.\n\n" +
    "Try rephrasing your question, or ask about the main topics covered in your notes."
}
