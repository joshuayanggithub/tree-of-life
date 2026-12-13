// A large example: a life plan built on Maslow's hierarchy of needs.
//
// One root: a full life. Each level of the hierarchy is a goal under it. Under each level are
// more specific goals, and under those are actions with a time, an amount or a place. Many actions serve more than
// one need, so the graph is not a simple tree: the reasons on those edges say why.
// The sixth level is self-transcendence, which Maslow added to the hierarchy late in his life.

import { buildDocument } from './sample'
import type { SampleEdge, SampleNode } from './sample'
import type { GoalDocument } from './model'

const NODES: SampleNode[] = [
  { id: 'life', title: 'I want to live a full life', notes: 'Maslow’s hierarchy of needs: each level rests on the levels below it.' },

  // 1. Physiological needs
  { id: 'body', title: 'My body has what it needs to run well', notes: 'Physiological needs: sleep, food, water, movement, warmth.' },
  { id: 'sleep', title: 'Sleep 7½ to 8 hours every night', notes: 'The same bedtime, ±30 minutes, also on weekends.' },
  { id: 'lights-out', title: 'Lights out at 23:00 on weeknights' },
  { id: 'no-phone', title: 'Charge the phone in the kitchen, not in the bedroom' },
  { id: 'caffeine', title: 'No coffee or tea after 14:00' },
  { id: 'bedroom', title: 'Keep the bedroom dark and at 18 °C' },
  { id: 'food', title: 'Eat food that keeps my energy steady' },
  { id: 'batch-cook', title: 'Cook lentils, rice and roast vegetables for the week every Sunday' },
  { id: 'protein', title: 'Eat 30 g of protein at breakfast' },
  { id: 'water', title: 'Drink 2 L of water: the desk bottle is empty by 17:00' },
  { id: 'move', title: 'Keep my body strong and mobile' },
  { id: 'lift', title: 'Lift weights Monday, Wednesday and Friday, 45 minutes' },
  { id: 'steps', title: 'Walk 8,000 steps a day: take calls on foot' },
  { id: 'mobility', title: '10 minutes of stretching after I wake up' },
  { id: 'checkups', title: 'Find health problems early' },
  { id: 'physical', title: 'Book the yearly physical and blood test each March' },
  { id: 'dentist', title: 'Dental cleaning every 6 months' },

  // 2. Safety needs
  { id: 'safety', title: 'I feel safe and secure', notes: 'Safety needs: money, a home, health, order.' },
  { id: 'buffer', title: 'Have six months of expenses in cash', notes: 'Target: 18,000 in a high-interest savings account.' },
  { id: 'autosave', title: 'Move 600 to savings automatically on each payday' },
  { id: 'budget', title: 'Record every expense in a budget app for 90 days' },
  { id: 'subscriptions', title: 'Cancel each subscription that I did not use last month' },
  { id: 'debt', title: 'Be free of high-interest debt' },
  { id: 'card', title: 'Pay off the credit card by December, highest interest first' },
  { id: 'home', title: 'Live in a stable, calm home' },
  { id: 'lease', title: 'Renew the lease for 2 years before the June deadline' },
  { id: 'lock', title: 'Repair the lock on the back door this week' },
  { id: 'insurance', title: 'Buy renter’s and disability insurance' },
  { id: 'future', title: 'Protect my future self' },
  { id: 'pension', title: 'Increase my pension contribution to 10% of salary' },
  { id: 'will', title: 'Write a will and name a health-care proxy' },
  { id: 'skills', title: 'Keep skills that employers need', notes: 'A good job is safety now and respect later.' },
  { id: 'course', title: 'Finish one professional certificate each year' },

  // 3. Love and belonging
  { id: 'belong', title: 'I belong and I am loved', notes: 'Love and belonging: partner, family, friends, community.' },
  { id: 'partner', title: 'Keep my relationship close' },
  { id: 'date', title: 'Date night with no phones every Thursday' },
  { id: 'checkin', title: 'A 10-minute talk about our week each Sunday evening' },
  { id: 'trip', title: 'A weekend away together each season' },
  { id: 'family', title: 'Stay close to my family' },
  { id: 'parents', title: 'Phone my parents every Sunday at 18:00' },
  { id: 'grandmother', title: 'Visit my grandmother on the first Sunday of each month' },
  { id: 'friends', title: 'Have five close friends that I see often' },
  { id: 'dinner', title: 'Cook dinner for friends on the first Saturday of each month' },
  { id: 'message', title: 'Send a message to one old friend each week' },
  { id: 'community', title: 'Be part of a community near my home' },
  { id: 'running-club', title: 'Join the Tuesday evening running club' },
  { id: 'garden', title: 'Work at the community garden two Saturdays a month' },

  // 4. Esteem
  { id: 'esteem', title: 'I respect myself, and others respect my work', notes: 'Esteem needs: skill, achievement, recognition, self-respect.' },
  { id: 'mastery', title: 'Become excellent at my craft' },
  { id: 'deep-work', title: 'One hour of focused work before I open email each day' },
  { id: 'hard-project', title: 'Ask my manager for one difficult project this quarter' },
  { id: 'visible', title: 'Make my work visible' },
  { id: 'talk', title: 'Give a talk at the team meeting each quarter' },
  { id: 'summary', title: 'Send my manager a short summary of results each Friday' },
  { id: 'article', title: 'Publish one article about what I learned each month' },
  { id: 'promises', title: 'Keep the promises that I make to myself' },
  { id: 'review', title: 'Weekly review on Friday at 16:00: what I kept and what I dropped' },
  { id: 'say-no', title: 'Say no to requests that are not in my top 3 priorities' },

  // 5. Self-actualization
  { id: 'become', title: 'I become the person I can be', notes: 'Self-actualization: growth, creativity, meaning.' },
  { id: 'create', title: 'Make things that did not exist before' },
  { id: 'fiction', title: 'Write 500 words of fiction each morning' },
  { id: 'piano', title: 'Practise the piano 20 minutes a day; play a recital in a year' },
  { id: 'learn', title: 'Never stop learning' },
  { id: 'books', title: 'Read 24 books this year: two each month' },
  { id: 'spanish', title: 'Take a Spanish course, then spend 2 weeks in Spain' },
  { id: 'autonomy', title: 'Choose my own path' },
  { id: 'vision', title: 'Write my five-year vision on one page by January' },
  { id: 'sabbatical', title: 'Save for a 3-month sabbatical in 2028' },
  { id: 'peace', title: 'Be at peace with what is' },
  { id: 'meditate', title: 'Meditate 15 minutes each morning' },
  { id: 'journal', title: 'Write three lines in a journal before bed' },

  // 6. Self-transcendence
  { id: 'beyond', title: 'I serve something larger than myself', notes: 'Self-transcendence: Maslow added it above self-actualization late in his life.' },
  { id: 'mentor', title: 'Help other people grow' },
  { id: 'mentee', title: 'Mentor one junior colleague: 1 hour every 2 weeks' },
  { id: 'workshop', title: 'Teach a free workshop at the library each term' },
  { id: 'giving', title: 'Give where it helps the most' },
  { id: 'donate', title: 'Give 5% of my income to effective charities' },
  { id: 'nature', title: 'Feel part of nature' },
  { id: 'hike', title: 'A day hike in the mountains each month' },
]

const EDGES: SampleEdge[] = [
  { parent: 'life', child: 'body', text: 'Level 1: the base of all the others' },
  { parent: 'life', child: 'safety' },
  { parent: 'life', child: 'belong' },
  { parent: 'life', child: 'esteem' },
  { parent: 'life', child: 'become' },
  { parent: 'life', child: 'beyond', text: 'Level 6: added by Maslow in 1969' },

  // 1. Physiological needs
  { parent: 'body', child: 'sleep', text: 'Each other need depends on sleep' },
  { parent: 'body', child: 'food' },
  { parent: 'body', child: 'move' },
  { parent: 'body', child: 'checkups' },
  { parent: 'sleep', child: 'lights-out' },
  { parent: 'sleep', child: 'no-phone', text: 'The phone keeps me awake' },
  { parent: 'sleep', child: 'caffeine' },
  { parent: 'sleep', child: 'bedroom' },
  { parent: 'food', child: 'batch-cook', text: 'No decisions about food on tired evenings' },
  { parent: 'food', child: 'protein' },
  { parent: 'food', child: 'water' },
  { parent: 'move', child: 'lift' },
  { parent: 'move', child: 'steps' },
  { parent: 'move', child: 'mobility' },
  { parent: 'move', child: 'running-club', text: 'Exercise is easier with other people' },
  { parent: 'move', child: 'hike' },
  { parent: 'checkups', child: 'physical' },
  { parent: 'checkups', child: 'dentist' },

  // 2. Safety needs
  { parent: 'safety', child: 'buffer', text: 'A loss of income must not become a crisis' },
  { parent: 'safety', child: 'debt' },
  { parent: 'safety', child: 'home' },
  { parent: 'safety', child: 'future' },
  { parent: 'safety', child: 'skills' },
  { parent: 'safety', child: 'checkups' },
  { parent: 'buffer', child: 'autosave', text: 'Saving must not depend on willpower' },
  { parent: 'buffer', child: 'budget' },
  { parent: 'buffer', child: 'subscriptions' },
  { parent: 'debt', child: 'card' },
  { parent: 'debt', child: 'budget' },
  { parent: 'home', child: 'lease' },
  { parent: 'home', child: 'lock' },
  { parent: 'home', child: 'insurance' },
  { parent: 'future', child: 'pension' },
  { parent: 'future', child: 'will' },
  { parent: 'future', child: 'insurance' },
  { parent: 'skills', child: 'course' },
  { parent: 'skills', child: 'deep-work' },

  // 3. Love and belonging
  { parent: 'belong', child: 'partner' },
  { parent: 'belong', child: 'family' },
  { parent: 'belong', child: 'friends', text: 'Friends must be made, and then kept' },
  { parent: 'belong', child: 'community' },
  { parent: 'partner', child: 'date' },
  { parent: 'partner', child: 'checkin', text: 'Small problems stay small' },
  { parent: 'partner', child: 'trip' },
  { parent: 'family', child: 'parents' },
  { parent: 'family', child: 'grandmother', text: 'She will not be here forever' },
  { parent: 'friends', child: 'dinner' },
  { parent: 'friends', child: 'message' },
  { parent: 'friends', child: 'running-club' },
  { parent: 'community', child: 'running-club' },
  { parent: 'community', child: 'garden' },
  { parent: 'food', child: 'dinner', text: 'Good food is better when shared' },

  // 4. Esteem
  { parent: 'esteem', child: 'mastery' },
  { parent: 'esteem', child: 'visible' },
  { parent: 'esteem', child: 'promises', text: 'Self-respect comes before the respect of others' },
  { parent: 'esteem', child: 'skills' },
  { parent: 'mastery', child: 'deep-work' },
  { parent: 'mastery', child: 'hard-project', text: 'Growth is at the edge of what I can do' },
  { parent: 'mastery', child: 'course' },
  { parent: 'visible', child: 'talk' },
  { parent: 'visible', child: 'summary' },
  { parent: 'visible', child: 'article' },
  { parent: 'visible', child: 'workshop', text: 'Teaching shows what I know' },
  { parent: 'promises', child: 'review' },
  { parent: 'promises', child: 'say-no' },
  { parent: 'promises', child: 'lights-out' },

  // 5. Self-actualization
  { parent: 'become', child: 'create' },
  { parent: 'become', child: 'learn' },
  { parent: 'become', child: 'autonomy' },
  { parent: 'become', child: 'peace' },
  { parent: 'create', child: 'fiction', text: 'The morning is when my mind is clearest' },
  { parent: 'create', child: 'piano' },
  { parent: 'create', child: 'article' },
  { parent: 'learn', child: 'books' },
  { parent: 'learn', child: 'spanish' },
  { parent: 'learn', child: 'course' },
  { parent: 'autonomy', child: 'vision' },
  { parent: 'autonomy', child: 'sabbatical', text: 'Savings give me the freedom to choose' },
  { parent: 'autonomy', child: 'say-no' },
  { parent: 'autonomy', child: 'review' },
  { parent: 'peace', child: 'meditate' },
  { parent: 'peace', child: 'journal' },
  { parent: 'peace', child: 'no-phone', text: 'Fewer inputs, a calmer mind' },

  // 6. Self-transcendence
  { parent: 'beyond', child: 'mentor' },
  { parent: 'beyond', child: 'giving' },
  { parent: 'beyond', child: 'nature' },
  { parent: 'mentor', child: 'mentee', text: 'Someone did this for me' },
  { parent: 'mentor', child: 'workshop' },
  { parent: 'giving', child: 'donate', text: 'Only after the six months of cash are saved' },
  { parent: 'giving', child: 'garden' },
  { parent: 'nature', child: 'hike' },
  { parent: 'nature', child: 'meditate' },
  { parent: 'partner', child: 'hike', text: 'Shared adventures keep us close' },
]

export function maslowDocument(): GoalDocument {
  return buildDocument(NODES, EDGES)
}
