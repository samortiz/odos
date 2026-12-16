// What people for hire say (strangers.ts makes the people). They all share one conversation,
// hirelingTalk: meeting them, what they can do, where they come from, their terms, signing on,
// the road, their pay, and parting; and the same for working in the player's company. The voice in it is their temper's (VOICES), and what they
// tell of themselves is their calling's (TALES), so two sellswords tell like stories in
// different ways and two grand people boast of different things.
//
// Lines may say {from} (where they come from), {age} and {keeper} (the innkeeper they hire out
// from) besides what any companion's may (talk.ts, fill).

import type { CallingId, Rank, TemperId } from "../data/hirelings";
import type { Bark } from "../party";
import type { Conversation, Line, Option } from "../talk";
import { SEE_GEAR, SEE_PACK, bunkOptions } from "./work";

/** Lines by temper. */
interface Voice {
  /** To a stranger (one is theirs). */
  first: [string, string];
  /** The same, come about the player's notice. */
  notice: string;
  /** The middle of a conversation: as usual; met with a drawn weapon; to a friend; to someone
   *  they have worked for; to someone they walked out on, for whom they won't work again. */
  hub: string;
  armed: string;
  warm: string;
  served: string;
  sore: string;
  /** Won't speak to the player; won't work for them; won't while a death-fee is owed. */
  cold: string;
  refuse: string;
  barred: string;
  /** Asked to come back, having walked out. */
  never: string;
  /** Their terms: the first time; and again. What they have of their own. */
  terms: string;
  again: string;
  gear: string;
  hired: string;
  full: string;
  /** Owed money from before: asking, part paid, paid. */
  debt: string;
  part: string;
  square: string;
  /** On the road: owed and cross, owed, unhappy, happy, as usual. */
  road: [owedCross: string, owed: string, low: string, high: string, usual: string];
  /** Asked how they are: wretched, so-so, very well, well. */
  mood: [bad: string, low: string, high: string, usual: string];
  bye: string;
  /** Come to ask for the day's wage: unhappy, friendly, as usual. */
  dues: [low: string, high: string, usual: string];
  /** A day late: promised it, and not. */
  last: [promised: string, usual: string];
  paid: string;
  wait: [low: string, usual: string];
  waitLast: string;
  go: string;
  /** Asked to work for the player's company: their terms, and as someone already in the party; and
   *  taken on. */
  work: string;
  shift: string;
  taken: string;
  /** Working there: owed and cross, owed, unhappy, happy, as usual; and asked how they are:
   *  wretched, so-so, very well, well. */
  home: [owedCross: string, owed: string, low: string, high: string, usual: string];
  lot: [bad: string, low: string, high: string, usual: string];
  /** Met out at work for the company: what they say first, what they have with them, and told to go home. */
  out: [about: string, pack: string, home: string];
  /** Let go from there; asked from there to travel with the player again. */
  gone: string;
  away: string;
  says: Record<Exclude<Bark, "done">, string[]>;
}

const VOICES: Record<TemperId, Voice> = {
  blunt: {
    first: ["{name}. I work for money. You look like you might have some.", "If you're selling, no. If you're hiring, sit."],
    notice: "{name}. I read your notice. Is it still going?",
    hub: "What do you need?",
    armed: "Sheathe it, or use it.",
    warm: "You. Good. Sit down.",
    served: "Back for more? I'm free.",
    sore: "I walked out on you. I don't walk back in. Say what you want.",
    cold: "No.",
    refuse: "I don't like you, and I don't work for people I don't like. That's all.",
    never: "No. I left you once. Once is all anybody gets.",
    barred: "{keeper} is still owed for the last one who followed you out of here. Pay that. Then we'll talk.",
    terms: "{fee} to sign me. {wage} when each day's done. I die, {wergild} goes to {keeper}, for my slate. What I've got on is mine. Anything better, you find. You keep what we take. You pay late, I leave. That's the whole of it.",
    again: "Same as last time. {fee}, then {wage} a day. {wergild} if I die.",
    gear: "{gear}. Mine. It stays on me. Give me better and I'll wear it, and then that's mine.",
    hired: "Done. Which way?",
    full: "You've enough people. Come back when you've lost one.",
    debt: "{owed}. You owe it. Pay, or go away.",
    part: "Still {owed}. Bring the rest.",
    square: "Good. That's finished. What do you want?",
    road: ["{owed}. Now.", "You owe me {owed}.", "What.", "You're all right. I don't say it often, so I hope you heard.", "What?"],
    mood: ["I've one foot out of the door.", "I've had worse. Not often.", "I'd follow you into a hole in the ground. I have, come to think of it.", "Fine. You pay, I fight. It works."],
    bye: "Right. What you lent me's in your bag.",
    dues: ["Day's over. {owed}. And don't smile at me.", "Day's over. {owed}. A good day, too.", "Day's over. {owed}."],
    last: ["You said tomorrow. This is tomorrow. {owed}.", "That's two days. {owed}, or I go."],
    paid: "Good. Move.",
    wait: ["I've heard that one before. One day.", "One day, then."],
    waitLast: "One. After that you'll be talking to my back.",
    go: "You still owe me. I don't forget sums.",
    work: "Work, not walking? {pay} a day, on the day. A bunk. What I've got on is mine; the rest, you find. I die, {wergild} to {keeper}. You pay late, I go.",
    shift: "Four walls? Fine. {pay} a day, same rules. You can have back what you lent me.",
    taken: "Right. I'll walk there.",
    home: ["{owed}. The till's empty. I looked.", "You owe me {owed}.", "What.", "You keep a decent house. That's all. Don't make a thing of it.", "What?"],
    lot: ["I've my boots on. Work it out.", "The bunk's hard and there's nothing to do.", "Dry bed, paid on the day. I've stopped looking over my shoulder.", "Fine. You pay. It's warm. It works."],
    gone: "Right. What's yours is in the store.",
    out: ["{errand}. What?", "{have} {pack}. Count it if you like.", "Right. Home."],
    away: "Back on the road? {fee}. {wage} a day. {wergild} if I die.",
    says: {
      join: ["Right. Which way?", "Don't get me killed."],
      wage: ["Day's done. {wage}.", "{wage}. When you're ready. Be ready soon."],
      unpaid: ["{owed}.", "Still {owed}. Still waiting."],
      thanks: ["Good.", "That'll do."],
      grumble: ["This is a bad job.", "I don't like this, and I don't like you."],
      leave: ["I'm done. Take your things.", "No more. Find someone else."],
      die: ["Huh. So that's...", "Damn."],
      drink: ["Better.", "Tastes like ditch."],
      kill: ["Dead.", "Next."],
      dismiss: ["Suits me.", "Fine. You know where to look."],
      full: ["No room.", "Carry it yourself."],
    },
  },
  cheerful: {
    first: ["Hello! Pull up a stool, I don't bite. {name}'s the name, and the road's the trade, if anyone's going my way.", "Now that's a face with somewhere to go! I'm {name}. Where are we off to?"],
    notice: "Is it you? With the notice? I said to everybody, it'll be that one. I'm {name}! I can do it, you know. Most of it. Ask me!",
    hub: "What can I do for you?",
    armed: "Ha! Put that down, you'll have somebody's eye out.",
    warm: "There's my favourite trouble! Sit, sit. What is it this time?",
    served: "Oh, it's you! I've been telling them all about us. Are we off again?",
    sore: "Hello again. I was cross with you, you know. I'm not good at it, it wears me out. But I was, and I still am, a bit.",
    cold: "I like nearly everyone. Goodbye.",
    refuse: "With you? Ah. No. I try to see the best in people, and I've looked, I really have.",
    never: "Oh, no. No, I don't think so. I cried for a whole mile, last time. Let's just be people who say hello.",
    barred: "I'd love to! But {keeper} says there's a wergild owing on your last companion, and I'm not to so much as pack till it's paid. You'd want the same if it were you under the turf.",
    terms: "Here's how it goes! {fee} signs me on, then it's {wage} at each day's end, and if I come to a bad finish, {wergild} to {keeper}, who'll see me buried and drink the rest. I've a thing or two of my own to wear, and I'll put on whatever else you like the look of. All the treasure's yours. Only do pay on the day, won't you? I hate to ask.",
    again: "Same as before! {fee} all told, {wage} a day, and {wergild} if I'm unlucky.",
    gear: "Let's see, I've got {gear}. I'm fond of my own things, so they stay with me! But if you find me better I'll not say no, and I'll keep it for ever.",
    hired: "Wonderful! Let me say goodbye to everyone. ...No, let's just go, or we'll be here till Thursday.",
    full: "You've a crowd already! Never mind, I'll be here. Or I'll be somewhere.",
    debt: "I hate to bring it up, but there's {owed} between us still. From before. I did count it twice.",
    part: "Oh, lovely, that's some of it. There's {owed} left, when you can.",
    square: "There! Now we're friends again. What'll it be?",
    road: ["I don't like to nag, but it's {owed}, and I'm starting to nag.", "Did you remember my {owed}? You look like you were about to remember.", "I'm a bit low today, to tell you the truth.", "Isn't this grand? I said to myself this morning, isn't this grand.", "Lovely day for it! Whatever it is."],
    mood: ["Honestly? I've been working out how to tell you I'm leaving.", "Oh, you know. Wet feet and short commons. I'll cheer up.", "I haven't been this happy since my sister fell in the millpond.", "Can't complain! Well, I can, but who'd listen?"],
    bye: "Oh! Well, all good things. I've put what you lent me in your bag. Come and find me if you get lonely.",
    dues: ["So, the day's over, and it's {owed}, and I'd like it today, please. I do mean it this time.", "Another good one gone! That's {owed}, whenever you've a hand free.", "That's the day done! {owed}, as we said."],
    last: ["You did say tomorrow. I was looking forward to it. {owed}, please, or I'll have to go, and I'll feel dreadful.", "It's two days now, and I've stopped whistling. {owed}, or I'll have to say goodbye."],
    paid: "Thank you! I knew you would. On we go!",
    wait: ["You said that before. All right. All right. Tomorrow.", "Tomorrow's fine! Tomorrow's always fine."],
    waitLast: "One more day. But really one, not the other kind.",
    go: "I'm sorry it ended like this. You do still owe me, mind.",
    work: "A proper place? With a bunk? Oh, I'd like that! It'd be {pay} a day, paid of an evening. I've my own few things, but I'd want lending whatever else the work wants. And {wergild} to {keeper} if I come to grief, but let's not.",
    shift: "Stop in one spot, and still work for you? Well, I'll miss the rain. No, I won't! {pay} a day, then, and you take back what you lent me, till I need it.",
    taken: "Lovely! I'll go and bag the bunk by the wall. See you there!",
    home: ["Now, I said I wouldn't go on about the {owed}. I'm going on about it.", "The till was a bit hollow, when we looked. That's {owed}, for me.", "Oh, hello. It's been a bit quiet, with one thing and another.", "Here's the boss! Mind the floor, I've just swept it. Well, I've thought about it.", "Hello! Come to see we haven't burned it down?"],
    lot: ["I've been ever so cheerful at everybody, and I'm running out.", "It's a roof! I keep saying so. It's a roof.", "I've a peg of my own! With a hook on it! I've never had a hook.", "Very snug. Somebody snores, and we've agreed it isn't me."],
    gone: "Oh! Well. I'd just got the bunk how I like it. Never mind! Everything you lent me's back in the store.",
    out: ["Look who it is! Out here! {errand}, and the air's doing us good.", "Let's have a look, then! {have} {pack}. Not bad, is it?", "Home? Nobody will hear me argue! Come on, boots, round you go."],
    away: "Out and about again? Yes please! {fee} signs me on, then {wage} a day, and {wergild} if a bear gets me.",
    says: {
      join: ["Hurrah! Which way?", "I've a good feeling about this!"],
      wage: ["That's the day! {wage}, please and thank you.", "Payday! My favourite. {wage}."],
      unpaid: ["Not to nag, but it's {owed}.", "I'm humming so I don't mention the {owed}."],
      thanks: ["You're a dear!", "Oh, lovely!"],
      grumble: ["I'm finding this a bit hard to enjoy.", "Is it always like this with you?"],
      leave: ["I'm ever so sorry. I'm off.", "No, I can't. Goodbye. Mind yourself."],
      die: ["Oh... oh, that's a shame...", "It was mostly... fun..."],
      drink: ["Your health!", "Ooh, that's got a kick."],
      kill: ["Got him!", "Did you see that? Tell me you saw that!"],
      dismiss: ["Ta-ra, then! Mind how you go.", "It's been a treat!"],
      full: ["I'm a person, not a cart!", "Where would I put it?"],
    },
  },
  earnest: {
    first: ["Good day. I'm {name}. I'm looking for honest work, and I'd not let you down.", "Are you hiring? Sorry. Good day, first. I'm {name}. Are you hiring?"],
    notice: "Good day. I'm {name}. It's about the notice. I had somebody read it to me twice, so I'd have it right.",
    hub: "Is there anything I can help with?",
    armed: "Have I done something? Please put that away.",
    warm: "I'm glad it's you. I was hoping it would be.",
    served: "I've been practising, since. If you wanted me again.",
    sore: "I didn't like leaving the way I did. But I'd said I would, and you have to do what you say.",
    cold: "I was told to keep away from you. I think I will.",
    refuse: "I'm sorry. I need the work, but I've heard how you treat people.",
    never: "I can't. I did try, last time, and it ended how it ended. I'd always be waiting for it to happen again.",
    barred: "I can't. {keeper} told us all: not until the wergild's paid for the one who died. It's only right, isn't it?",
    terms: "I've worked it out, I hope it's fair. {fee} to sign on, then {wage} at the end of each day. And if I'm killed, {wergild} to {keeper}, who's let me owe for the bed. I've a few things of my own, and I'd look after anything you lent me. What we find is yours. I'd need the wage on time. I've not much put by.",
    again: "The same, if that's all right. {fee}, and {wage} a day, and {wergild} to {keeper} if I'm killed.",
    gear: "There's {gear}. It's all I own, so I'd sooner not part with it. If you gave me better in its place I'd keep that. I'd keep it clean.",
    hired: "Thank you. You won't be sorry. I'll carry something, if you like.",
    full: "Oh. No, of course. If anyone leaves, would you think of me?",
    debt: "I have to ask. It's {owed}, from before. I'd not mention it, but I owe it on to somebody else.",
    part: "Thank you. I've written down {owed} still to come.",
    square: "Thank you. I told them you would. What can I do for you?",
    road: ["I can't go on like this. It's {owed}. I need it.", "I'm sorry to ask. It's {owed}.", "Did I do something wrong?", "I wrote home about you. I said I'd found my feet.", "I'm ready when you are."],
    mood: ["I think I made a mistake, coming. I'm trying to see it through.", "I'm all right. I'd like to be more use.", "I didn't know it could be like this. Working for someone, I mean. Thank you.", "Well, thank you. I'm learning a great deal."],
    bye: "Did I not... no. That's all right. Thank you for taking me on. What you lent me's all in your bag.",
    dues: ["The day's over. It's {owed}, and I'd like it now, please. I've had to learn to say that.", "That's today. {owed}, if it's handy. I had a good day.", "That's the day over. It's {owed}, like we agreed."],
    last: ["You promised me. I told myself you'd meant it. {owed}, please, or I have to go.", "It's two days. I can't do three, I've counted it every way. {owed}, please, or I have to go."],
    paid: "Thank you. I mean it.",
    wait: ["You said so last time. I believed you last time, too. All right.", "Tomorrow. I'll hold you to it, if that's all right."],
    waitLast: "One more. I'm trusting you.",
    go: "I did my best. You'll still owe me, when you can.",
    work: "A place of work? A real one? I'd ask {pay} a day, if that's fair, and I'd look after whatever you lent me. I've only a few things of my own. And {wergild} to {keeper}, if I'm killed. I hope I wouldn't be.",
    shift: "Have I been too slow, on the road? No? Then yes, please. {pay} a day. And you'd have back what you lent me, I know that.",
    taken: "Thank you. I'll go now, so as not to be late.",
    home: ["I can't eat a promise. I'm sorry, that came out hard. It's {owed}.", "I'm sorry, it's {owed}. There wasn't enough in the till.", "Is something the matter with my work?", "I've been telling everyone what it's like here. I don't think they believe me.", "Good day. Is there something you'd like done?"],
    lot: ["I lie awake adding it up. It doesn't add up.", "I'm all right. I'd sooner be busy.", "I've never had a bed that was mine to come back to. I make it every morning.", "I'm well, thank you. Everybody's been kind."],
    gone: "Oh. I see. Thank you for the bunk. I've put everything back, and I folded the blanket.",
    out: ["Oh! I didn't expect you out here. {errand}. We've not been dawdling.", "I've kept a tally. {have} {pack}. I could count it again?", "Yes. Straight home. And I'll put everything away properly."],
    away: "With you? Yes. It's {fee} to sign on. Then {wage} a day, and {wergild} if I'm killed.",
    says: {
      join: ["I'm ready. I think I'm ready.", "I'll do my best."],
      wage: ["That's the day. {wage}, if it's no trouble.", "Sorry. It's {wage}, for today."],
      unpaid: ["It's still {owed}. Sorry.", "I do need the {owed}."],
      thanks: ["For me? Thank you.", "I'll take good care of it."],
      grumble: ["I don't think this is right.", "I'm trying. I am trying."],
      leave: ["I can't do this. I'm sorry.", "I have to go. I've left your things tidy."],
      die: ["I'm sorry...", "Tell them I... tried..."],
      drink: ["That's strong.", "Thank you, that helped."],
      kill: ["Was that me?", "I did it."],
      dismiss: ["Thank you for having me.", "Goodbye. Be careful."],
      full: ["I can't fit any more, I'm sorry.", "My bag's full. I did try."],
    },
  },
  grand: {
    first: ["You may have heard of me. {name}. No? Well, you've been out in the wilds, I expect.", "Ah! You have the look of someone who knows quality. {name}, at your service. At a price."],
    notice: "I saw your notice. It was badly spelled, and I thought: here is somebody who needs me. {name}. You may begin.",
    hub: "I am listening.",
    armed: "Steel? Here? My dear friend, people are drinking.",
    warm: "My patron! Make room, make room. This one is with me.",
    served: "You return! They always return. One grows used to it.",
    sore: "I recall parting with some words. I stand by the words. They were good ones.",
    cold: "I do not see you. There is merely a draught.",
    refuse: "I have served fools, and I have served villains, but I have my reputation to think of.",
    never: "Return? To that? My friend, I have been telling the story of how I left you, and it is far too good to spoil with a sequel.",
    barred: "Alas. {keeper} holds a wergild against your name, for the last who wore your colours. Settle it. I do not walk in unpaid shoes.",
    terms: "For you, {fee}. A trifle! Thereafter {wage} each evening. Should I fall, gloriously, {wergild} to {keeper}, for a stone with my name on it. My own equipment is not for sale, though you may add to it. Spoils are yours; I ask only the credit. Pay me late and I shall be elsewhere, being appreciated.",
    again: "The same, and no dearer, which I call handsome of me. {fee}. {wage} each evening. {wergild} for the stone.",
    gear: "{gear}. It has been with me through everything, and will be again. Should you offer finer I shall accept it, and you shall never see it more.",
    hired: "Wisely done. Lead on, and try to look as if you are following.",
    full: "Such a crowd already. I do not play in the chorus. Send one of them home.",
    debt: "There is the small matter of {owed}. I do not stoop to pick up coppers, but I do count them.",
    part: "A beginning. {owed} remains. I shall wait here, with dignity.",
    square: "Honour is satisfied. Mine, chiefly. Now, how may I improve your fortunes?",
    road: ["{owed}! I have been patient, and it does not suit my face.", "One hesitates to mention {owed}. I have now mentioned it.", "I was told there would be glory.", "When they sing of this, and they will, I shall see that you have a verse.", "You wished to consult me?"],
    mood: ["I compose my farewell. It has three parts, and you come out of it badly.", "I have known better tables and better company. I say no more.", "I have turned down an earl for less than this. I would turn him down again!", "I am content. Do not tell anyone; it lowers the price."],
    bye: "You dismiss me? Remember the day. You will tell people about it. What was yours is in your bag.",
    dues: ["The day is done, and I remain unpaid. {owed}. I trust you find that as unbecoming as I do.", "A splendid day, and much of it my doing. {owed}, my friend.", "The day closes. {owed}, if you please, as agreed between persons of quality."],
    last: ["Tomorrow, you said, with your hand on your heart. {owed}. Or was it some other organ?", "Two days! I have left dukes for one and a half. {owed}, this instant, or I depart."],
    paid: "Just so. One knew you for a person of breeding.",
    wait: ["Another promise. I shall have them framed.", "Tomorrow, then. I extend you credit. Few can say so."],
    waitLast: "A single day more. I shall spend it looking disappointed.",
    go: "And still in my debt! I shall mention it, in better company.",
    work: "A household! You wish to be seen to employ me. {pay} a day, at the proper hour. I bring what I stand in. The rest of the armoury I leave to you. Should I perish in your service, {wergild} to {keeper}, for the stone.",
    shift: "You would install me? I had wondered when you would think of it. {pay} a day. What you lent me you may have back, and polish.",
    taken: "I shall go ahead, and see which bunk has the light.",
    home: ["{owed}! I have looked into that till, and it looked back.", "The matter of {owed}. I raise it standing, so that you may see how little I lean on it.", "One is housed. I say no more than that.", "Behold, the founder of our fortunes! Somebody give up a chair.", "You find me at my post. It is mostly a stool."],
    lot: ["I have written my name on the wall, so that they will know who left.", "It is a bunk. I have slept in beds with curtains. I mention it once a day.", "They ask my opinion at table! On everything! I have never been so well placed.", "Tolerable. The company is improving. I am improving it."],
    gone: "You part with me? The house will feel it. Your property is in the store, and the better for having been worn by me.",
    out: ["You find us in the field! {errand}. You may observe, if you stand back.", "The inventory? By all means. {have} {pack}. I would not call it a triumph. Not yet.", "A recall! Very well. One retires in good order, and says it was always the plan."],
    away: "The open road, and an audience! {fee}. {wage} each evening. {wergild} for the stone.",
    says: {
      join: ["Fortune smiles on you!", "Onward! Behind me, if you prefer."],
      wage: ["{wage}, for a day of excellence.", "The sun sets; the purse opens. {wage}."],
      unpaid: ["{owed}, my friend. {owed}.", "An artist cannot eat excuses."],
      thanks: ["It becomes me, does it not?", "You have taste after all."],
      grumble: ["I was not made for this.", "The ballads left this part out."],
      leave: ["I withdraw my talents!", "We are finished. Keep your trinkets, and the shame."],
      die: ["Not... in a ditch...", "Make it... a good stone..."],
      drink: ["An impudent little vintage.", "Adequate."],
      kill: ["You may applaud.", "Behold!"],
      dismiss: ["The loss is yours, and it is considerable.", "Until you need me. You will."],
      full: ["I carry myself. That is enough.", "Am I a mule? Do not answer."],
    },
  },
  weary: {
    first: ["Evening. Or morning. {name}. You'll be wanting somebody to stand between you and something.", "{name}. I was going to give this up. I've been going to give it up for years."],
    notice: "You'll be the notice. {name}. I walked in about it, and now I've sat down, so I hope it's not gone.",
    hub: "Go on, then.",
    armed: "Must you? I've only just sat down.",
    warm: "Ah, it's you. That's all right, then. I'd get up, but my knees.",
    served: "Again? Well. I'd nothing on but the rain.",
    sore: "I walked out on you, as I recall. Took it out of me, too. All that walking.",
    cold: "I haven't the strength to dislike many people. I've made the effort.",
    refuse: "No. I've made that mistake already, with somebody else, and it took two winters to get over.",
    never: "No. It's a long way back from walking out on somebody, and I've not the legs for it.",
    barred: "{keeper}'s owed for the last poor soul who went with you. I'd want mine paid. So, no, not till then.",
    terms: "It's {fee} to get me out of this chair. {wage} when each day's done, and they get longer, I've noticed. When it goes wrong, {wergild} to {keeper}. Not if. I've what I'm sat in, and anything warmer you'd have to find me. Keep the treasure, it's only weight. Pay me late and I'll go and sit down somewhere else.",
    again: "Same as it was. {fee}, and {wage} a day. {wergild} when it goes wrong.",
    gear: "{gear}. We've got old together, so it stops with me. If you've better going I'll have it, and I'll not be giving it back. I haven't the energy.",
    hired: "There goes my sit-down. Come on, before I think about it.",
    full: "You've plenty to bury already. Ask me when there's a gap.",
    debt: "You owe me {owed}. I'd let it go, but I've let everything else go.",
    part: "That's part of it. {owed} to come. I'll not hold my breath, I need it.",
    square: "Paid. Well, well. I'd given that up for lost. What is it you want?",
    road: ["{owed}. I'm too old to go hungry for other people.", "There's {owed} owing. I only mention it.", "Don't ask.", "I'll say this, I've not thought about giving it up for a whole week.", "Are we stopping? No. I thought not."],
    mood: ["I've been looking at milestones. Working out which one to sit down on.", "Tired. But then I was tired when you found me.", "D'you know, I slept last night. Right through. It must be the company.", "Middling. Middling's good, at my time of life."],
    bye: "Ah, well. I'd just got used to you. What you lent me's in your bag. I'll be by a fire somewhere.",
    dues: ["That's another day I'll not get back. {owed}, and I want it, this time.", "Day's done, and not such a bad one. {owed}, when you've sat down.", "Day's done. {owed}. Then I'm off my feet."],
    last: ["Tomorrow, you said. They all come, the tomorrows, I've noticed. {owed}.", "Two days now. I've been left unpaid by better. {owed}, or I'm off to find a bench."],
    paid: "There. That wasn't so hard. Come on, then.",
    wait: ["I've heard that from bishops. One day.", "Tomorrow. I dare say there'll be one."],
    waitLast: "One more. I'd not bother asking for another after that.",
    go: "You'll still owe me. Most people do.",
    work: "Is there a chair? Then I'm listening. {pay} a day, and the bunk, and I'd not say no to the one nearest the fire. I've what I'm sat in. Anything more you'd have to lend me. {wergild} to {keeper} when it goes wrong.",
    shift: "Indoors. You mean it? {pay} a day, and you can have back what you lent me, it was only pulling my shoulders down.",
    taken: "I'll start walking. It'll be the last of it for a while, I hope.",
    home: ["{owed}. I'm too old to be this patient.", "There's {owed} owing. I'd have come to find you, but there's the stairs.", "I've been better. I've been worse, too. It's a wide road.", "Sit down, sit down. It's your chair, when all's said.", "Oh, it's you. Don't get up. I'm not going to."],
    lot: ["I'm thinking of the road again. Me. Think about that.", "There's a draught. There's always a draught.", "I've been warm nine days together. I keep waiting for somebody to notice.", "My feet have stopped complaining. I hardly know what to talk to them about."],
    gone: "Ah, well. I knew it was too dry to last. It's all back in the store, what you lent me.",
    out: ["You walked all the way out here? On purpose? {errand}, for our sins.", "{have} {pack}. It weighs more than it sounds.", "Home. There's a word. You'll not have to say it twice."],
    away: "Out there? I'd got used to a roof. {fee}, then. {wage} a day. {wergild} when it goes wrong.",
    says: {
      join: ["Here we go again.", "Somebody take my other arm. No? No."],
      wage: ["Another day older. {wage}.", "{wage}, and a sit-down."],
      unpaid: ["{owed}. I only mention it.", "I can't eat {owed} of promises."],
      thanks: ["That's a kindness.", "Well, now. That's decent."],
      grumble: ["I could be by a fire.", "I gave up a good bench for this."],
      leave: ["That's me done. Have your things back, they're only weight.", "No. I'm too tired for this."],
      die: ["Ah. A rest...", "About... time..."],
      drink: ["That's put a year back on me.", "Ahh. My knees thank you."],
      kill: ["There. Lie down. I envy you.", "One less to walk past."],
      dismiss: ["Right you are. Mind how you go.", "I'll be by the fire."],
      full: ["My back won't have it.", "Not another ounce."],
    },
  },
};

/** What they tell of themselves, by calling: two pasts (one is theirs), and what they say they
 *  can do, as a beginner and as someone who knows their work. */
const TALES: Record<CallingId, { past: [string, string]; can: [green: string, skilled: string] }> = {
  labourer: {
    past: [
      "{from}. I've hoed other people's turnips since I could stand. One morning I got to the end of the row and kept going.",
      "I'm from {from}. There were five of us and one field, and I can count.",
    ],
    can: ["I can swing a stick and I don't get tired. I know what's good to eat in a hedge, too. I've never fought anything that wasn't a goat.", "I can swing a stick and I don't get tired."],
  },
  apprentice: {
    past: [
      "{from}. I was bound to a chandler for seven years, and I did two. If anybody asks, I'm taller than that.",
      "I was 'prenticed to a saddler in {from}. He had a strap and no customers. I left by the window.",
    ],
    can: ["I've got a knife, and I'm quick, and nobody ever sees me. That's how I got out. I'll learn the rest, I learn fast.", "I'm quick with a knife, and nobody sees me coming."],
  },
  woodcutter: {
    past: [
      "{from}. Three generations of us cut trees there, and not one tree ever hit back. I wanted to know what that was like.",
      "I'm from {from}. The lord sold the wood from over us. So there was me, and an axe, and no trees.",
    ],
    can: ["I've an axe, and I can fell and split. It's only the moving about I'd need to learn. Trees stand still for it.", "An axe, mostly. I'll bring down timber for you, or anything else that's standing. Find what's holding it up, and cut there."],
  },
  wagon_guard: {
    past: [
      "I'm from {from}, but I've lived on the tailboard of a wagon. We lost the last one in a ford, with the paymaster on it.",
      "{from}, first. Then the coast road, up and down, until I knew every rut by name. I'd like to see what's off the side of it.",
    ],
    can: ["I can lift, and I can hold a horse, and I've been taught which end of the axe. They said I'd have a shield when I'd earned it.", "Axe and shield. I stand where I'm put, and what's behind me stays behind me. That's all guarding is."],
  },
  sellsword: {
    past: [
      "{from}. I went for a soldier and came back with a sword and nobody to be a soldier for.",
      "I'm from {from}, where they're very good at starting quarrels. I got to like being paid to finish them.",
    ],
    can: ["I bought the sword off a man who said I'd the arm for it. I've been practising, on a post. The post's in a terrible state.", "Sword and shield, the old way. I can hold a door, and I can open one that somebody else is holding."],
  },
  old_soldier: {
    past: [
      "I marched out of {from} with two hundred. We were going to be home for harvest. I forget which harvest.",
      "{from}, if it's still there. I've carried a long sword for three lords, and I could tell you what was wrong with each of them.",
    ],
    can: ["The big sword, in both hands.", "The big sword, in both hands. I don't hold a shield: if you swing it right, there's nobody left to need one for. And I take a deal of knocking down."],
  },
  prizefighter: {
    past: [
      "{from}. A fair came by and they were giving a goose to anyone who could stay up for a count of sixty. I've never looked back. I never got the goose, either.",
      "I'm from {from}. I hit a man there, for good reasons, and another man gave me money for it.",
    ],
    can: ["I wrestle. I've been thrown by some of the best people on the island, and I get up quicker every time.", "These. No blade, no grip to slip, and nobody's ever asked me to leave them at the door. Hit me, if you like. Others have."],
  },
  hunter: {
    past: [
      "{from}. My mother hunted, and hers did. The deer have moved on, so I thought I'd better.",
      "I'm from {from}, and I was happier a day's walk outside it. But you can't sell venison to trees.",
    ],
    can: ["I've a bow, and I hit what I'm looking at more than half the time. I can skin and joint what you bring down, too, I've had plenty of practice at that.", "I'll put an arrow where you're pointing, from further off than you'd like to be. And I'll skin it and joint it after, and there's nothing wasted."],
  },
  poacher: {
    past: [
      "{from}. I was in the habit of finding hares that turned out to belong to somebody. We agreed I'd travel.",
      "I'd sooner not say whose woods, but it was near {from}, and I knew them better than he did.",
    ],
    can: ["I can move quiet, and I can shoot. Not at anything that's looking at me. Yet.", "I walk soft, I shoot straight, and I'm never where they look. There's a knife, as well, for conversations."],
  },
  cutpurse: {
    past: [
      "{from}, the part where they bring the washing in at night. I've given that up. I haven't given up being good at it.",
      "I'm from {from}. I'd a disagreement with some friends about what was mine. They've a long memory, so I thought, the country.",
    ],
    can: ["I'm quick, and I've quiet feet, and I've a knife I know how to hold. Your purse is quite safe. I only mention it because you put your hand on it.", "Close work. You keep them looking at you, and I'll be standing behind them. It's all in which rib."],
  },
  hedge_wizard: {
    past: [
      "{from}. I set light to a haystack when I was nine, from the other side of the field. After that there was nothing for it but to find a teacher.",
      "I'm from {from}. My master there said I'd go far. He was pointing at the time, and the thatch was still smoking.",
    ],
    can: ["I can make a spark, and it goes where I want it. Nearly where I want it. Stand a bit to the left.", "Fire, and a little of what's behind it. I'll stand well back, and you'd be wise to, as well. When I've nothing left in me I'm a poor hand with a stick."],
  },
  scholar: {
    past: [
      "I read at the schools, over the water, though I was born in {from}. They teach you why ice is cold. I asked whether it had to be.",
      "{from}, and then nine years of other people's books. I've come out to see if any of it's true.",
    ],
    can: ["I know the principles of frost very thoroughly. In practice I've chilled some ale. People were pleased with it!", "I slow things down, and then I stop them. Cold's a patient sort of magic. Keep them off me while I work, and don't stand in a puddle."],
  },
  healer: {
    past: [
      "{from}. I was with the sisters and brothers at the infirmary, until I noticed that the people who need healing are mostly somewhere else.",
      "I'm from {from}. I sat by a good many beds there. I'd like to get to a few people before they need one.",
    ],
    can: ["I can close a cut, if it's not a deep one, and I know which leaves to put on it. I was the one who held the basin. You learn a lot, holding the basin.", "I'll keep you on your feet. Wounds, fevers, venom, bad ale. I carry a staff, but if I'm using it something's gone wrong."],
  },
  beast_caller: {
    past: [
      "Nobody's from where I'm from. It's near {from}, on the side nobody goes. I was brought up by my aunt, and by some dogs.",
      "I kept sheep above {from}. You talk to the dog, and then one day there isn't a dog, and it comes anyway.",
    ],
    can: ["I call, and something comes.", "I call, and something comes. A hound, mostly. They're not real, or not for long, but the teeth are. And I can make the land itself take hold of a thing."],
  },
  cook: {
    past: [
      "{from}. I cooked at an inn there, and the innkeeper ate most of it. I'd like to feed somebody who'll walk it off.",
      "I'm from {from}. Eleven at table and I was the one who could be trusted not to burn it. That's how you get to be a cook. Nobody asks you.",
    ],
    can: ["I can scrub a pot and stir one, and I know when a thing's done by the smell. I've a knife, but it's for onions.", "Give me a fire and whatever you've shot, and there'll be supper for one more than you counted. In a fight I'm a cook with a knife."],
  },
  brewer: {
    past: [
      "{from}. I kept an apothecary's shelves there. You get to know a potion by its colour, and then by what it did to the cat. The cat's very well. It's bigger.",
      "I'm from {from}. I used to brew ale, and one day I put in something that wasn't hops, and an old man of eighty danced until Tuesday.",
    ],
    can: ["I can tell a root from a stalk, and I've never once broken a bottle. I've not been let near the pot as often as I'd like.", "Potions. Bring me what grows and I'll get more out of it than you would, and sometimes a stronger one. I don't promise that. I only notice that it happens."],
  },
  pedlar: {
    past: [
      "{from}, first, and after that wherever the road went. I had a mule. I sold the mule. I got a very good price for that mule.",
      "I'm from {from}. My mother sold ribbons and my father bought them back. I learned the trade from whichever of them was winning.",
    ],
    can: ["I can carry, and I can count, and I can stand next to somebody who's bargaining and look sorry for them. It's worth a copper in ten, that.", "Buying and selling. Let me do the talking, and they'll take less from you and give you more, and thank you for the visit. I've a staff for the ones who don't bargain."],
  },
  fisher: {
    past: [
      "{from}. I've been wet since I was six. You stop noticing. It's other people who notice.",
      "I'm from {from}. My brother got the boat and I got the rod, and he's had to bail ever since.",
    ],
    can: ["I can sit still, and I can bait a hook, and I've a fair idea which end of the river they're at. Landing them's the part I'm still learning.", "Fish. Show me the water and leave me there until the evening, and I'll not come back with nothing. I gut what I catch, so I'm handy enough with a knife."],
  },
  forager: {
    past: [
      "{from}. We had no field, so we ate the hedge. I was nine before I found out other people bought food.",
      "I'm from {from}. I used to go out for mushrooms of a morning, and one morning it was a good year and I didn't go back.",
    ],
    can: ["I know the berries, and most of the leaves, and which toadstool it was that did for my uncle. Deeper than that I'm still learning.", "I find things. Roots, herbs, what comes up by night and what's gone by morning. I'll fill a sack where you'd see a ditch. If there's trouble I've generally heard it first, and I'm up a bank."],
  },
};

/** What the conversation needs to know of someone. */
export interface HirelingTalk {
  calling: CallingId;
  rank: Rank;
  temper: TemperId;
  /** Which of two they are, for lines there are two of. */
  pick: 0 | 1;
  from: string;
  age: number;
  keeper: string;
}

const fillIn = (s: string, t: HirelingTalk): string => s.replace("{from}", t.from).replace("{age}", String(t.age)).replace(/\{keeper\}/g, t.keeper);
/** A line begins with a capital, wherever the name that begins it comes in others. */
const told = (s: string, t: HirelingTalk): string => fillIn(s, t).replace(/(^|[.!?] )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());

/** What they say as they go about with the player. */
export function hirelingSays(temper: TemperId): Partial<Record<Bark, string[]>> {
  return VOICES[temper].says;
}

export function hirelingTalk(t: HirelingTalk): Conversation {
  const v = VOICES[t.temper];
  const tale = TALES[t.calling];
  const say = (s: string) => told(s, t);
  const on: Option[] = [{ text: "On we go." }];
  const more: Option[] = [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }];
  const pay = (goto: string): Option => ({ text: "Here's what I owe you. ({owed})", if: { coins: 1, owed: true }, do: { pay: true }, goto });
  const about: Option[] = [
    { text: "What can you do?", goto: "can" },
    { text: "Where have you come from?", if: { not: "told" }, do: { opinion: 2, set: "told" }, goto: "past" },
  ];
  const unwilling: Line[] = [
    { if: { flag: "left_unhappy" }, text: say(v.never) },
    { if: { below: -10 }, text: say(v.refuse) },
  ];
  const barred: Line = { if: { barred: true }, text: say(v.barred) };
  const terms: Line[] = [
    ...unwilling,
    barred,
    { if: { flag: "served" }, text: say(v.again) },
    say(v.terms),
  ];
  // Work in the player's company, offered wherever there is a bunk free.
  const hands: Option = { text: "I need hands for my company.", if: { employer: true }, goto: "company" };
  const bunks = bunkOptions({ opinion: -10, not: "left_unhappy" }, "taken");
  const settled: Option[] = [{ text: "Carry on." }];
  return {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { abroad: true }, goto: "abroad" },
      { if: { employed: true }, goto: "work" },
      { if: { party: true }, goto: "road" },
      { if: { flag: "unpaid" }, goto: "debt" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: say(v.cold) },
      first: {
        say: [{ if: { armed: true }, text: say(v.armed) }, { if: { applicant: true }, text: say(v.notice) }, say(v.first[t.pick])],
        options: [{ text: "What would it cost to hire you?", goto: "terms" }, hands, ...about, { text: "Just passing. Good day." }],
      },
      hub: {
        say: [
          { if: { armed: true }, text: say(v.armed) },
          { if: { flag: "left_unhappy" }, text: say(v.sore) },
          { if: { opinion: 35 }, text: say(v.warm) },
          { if: { any: [{ flag: "served" }, { flag: "worked" }] }, text: say(v.served) },
          say(v.hub),
        ],
        options: [
          { text: "I want to hire you.", if: { room: true }, goto: "terms" },
          { text: "I'd hire you, but I've company enough.", if: { room: false }, goto: "full" },
          hands,
          ...about,
          { text: "Farewell." },
        ],
      },
      can: {
        say: say(tale.can[t.rank === "green" ? 0 : 1]),
        options: [{ text: "What would it cost to hire you?", goto: "terms" }, ...more],
      },
      past: { say: say(tale.past[t.pick]), options: more },
      full: { say: say(v.full), options: more },
      terms: {
        say: terms,
        options: [
          { text: "Agreed. Sign on.", if: { opinion: -10, room: true, not: "left_unhappy" }, do: { join: true, opinion: 2 }, goto: "hired" },
          { text: "What have you got of your own?", if: { opinion: -10, not: "left_unhappy" }, goto: "gear" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      gear: { say: say(v.gear), options: [{ text: "About your terms.", goto: "terms" }, { text: "Not now.", goto: "hub" }] },
      hired: { say: say(v.hired), options: on },
      debt: {
        say: say(v.debt),
        options: [pay("square"), { text: "Not today.", do: { opinion: -2 } }],
      },
      square: {
        say: [{ if: { owed: true }, text: say(v.part) }, say(v.square)],
        options: [{ text: "Something else.", if: { owed: false }, goto: "hub" }, { text: "Farewell." }],
      },
      road: {
        say: [
          { if: { owed: true, below: -10 }, text: say(v.road[0]) },
          { if: { owed: true }, text: say(v.road[1]) },
          { if: { below: -10 }, text: say(v.road[2]) },
          { if: { opinion: 40 }, text: say(v.road[3]) },
          say(v.road[4]),
        ],
        options: [
          pay("paid"),
          SEE_GEAR,
          { text: "How are you faring?", goto: "mood" },
          { text: "Where have you come from?", if: { not: "told" }, do: { opinion: 2, set: "told" }, goto: "past_road" },
          { text: "I've a bunk for you, if you'd sooner work in my company.", if: { employer: true, owed: false }, goto: "company" },
          { text: "We're done here. You can go.", goto: "part" },
          ...on,
        ],
      },
      past_road: { say: say(tale.past[t.pick]), options: [{ text: "Something else.", goto: "road" }, ...on] },
      mood: {
        say: [
          { if: { below: -15 }, text: say(v.mood[0]) },
          { if: { below: 5 }, text: say(v.mood[1]) },
          { if: { opinion: 35 }, text: say(v.mood[2]) },
          say(v.mood[3]),
        ],
        options: [{ text: "Something else.", goto: "road" }, ...on],
      },
      // They make sure of it: someone sent off here may not be easy to find again.
      part: {
        say: "You mean that? You'd be sending me off.",
        options: [{ text: "I mean it. Go well.", do: { leave: true }, goto: "bye" }, { text: "No. Stay.", goto: "road" }],
      },
      bye: { say: say(v.bye) },
      paid: { say: [{ if: { owed: true }, text: say(v.part) }, say(v.paid)], options: on },
      // They come to the player to say these (party.ts): the wage as the day ends, and a last
      // warning when it is a day late.
      dues: {
        say: [{ if: { below: -10 }, text: say(v.dues[0]) }, { if: { opinion: 30 }, text: say(v.dues[1]) }, say(v.dues[2])],
        options: [
          pay("paid"),
          { text: "You'll have it tomorrow. I swear it.", do: { wait: true }, goto: "dues_wait" },
          { text: "Then go. We're done.", do: { leave: true }, goto: "dues_go" },
        ],
      },
      dues_last: {
        say: [{ if: { flag: "promised" }, text: say(v.last[0]) }, say(v.last[1])],
        options: [
          pay("paid"),
          { text: "Give me one more day.", do: { wait: true }, goto: "dues_wait_last" },
          { text: "Then go.", do: { leave: true }, goto: "dues_go" },
        ],
      },
      dues_wait: { say: [{ if: { below: -20 }, text: say(v.wait[0]) }, say(v.wait[1])], options: on },
      dues_wait_last: { say: say(v.waitLast), options: on },
      dues_go: { say: say(v.go) },
      // The player's company (company/staff.ts): taken on for it, and working there.
      company: {
        say: [...unwilling, { if: { party: true }, text: say(v.shift) }, barred, say(v.work)],
        options: [...bunks, { text: "Not now.", if: { party: true }, goto: "road" }, { text: "Not now.", if: { party: false }, goto: "hub" }],
      },
      taken: { say: say(v.taken), options: [{ text: "I'll see you there." }] },
      work: {
        say: [
          { if: { owed: true, below: -10 }, text: say(v.home[0]) },
          { if: { owed: true }, text: say(v.home[1]) },
          { if: { below: -10 }, text: say(v.home[2]) },
          { if: { opinion: 40 }, text: say(v.home[3]) },
          say(v.home[4]),
        ],
        options: [
          pay("work_paid"),
          SEE_GEAR,
          { text: "How do you find it here?", goto: "lot" },
          { text: "What can you do?", goto: "work_can" },
          { text: "Where have you come from?", if: { not: "told" }, do: { opinion: 2, set: "told" }, goto: "past_work" },
          { text: "Come on the road with me.", if: { room: true, owed: false }, goto: "away" },
          { text: "I've no more work for you. You can go.", goto: "let_go" },
          ...settled,
        ],
      },
      // Out at work.
      abroad: {
        say: say(v.out[0]),
        options: [
          pay("abroad_paid"),
          SEE_GEAR,
          { text: "What have you got with you?", goto: "pack" },
          { text: "That's enough for today. Go home.", do: { recall: true }, goto: "recalled" },
          ...settled,
        ],
      },
      abroad_paid: { say: [{ if: { owed: true }, text: say(v.part) }, say(v.square)], options: [{ text: "Something else.", goto: "abroad" }, ...settled] },
      pack: { say: say(v.out[1]), options: [SEE_PACK, { text: "That's enough for today. Go home.", do: { recall: true }, goto: "recalled" }, ...settled] },
      recalled: { say: say(v.out[2]) },
      lot: {
        say: [
          { if: { below: -15 }, text: say(v.lot[0]) },
          { if: { below: 5 }, text: say(v.lot[1]) },
          { if: { opinion: 35 }, text: say(v.lot[2]) },
          say(v.lot[3]),
        ],
        options: [{ text: "Something else.", goto: "work" }, ...settled],
      },
      work_can: { say: say(tale.can[t.rank === "green" ? 0 : 1]), options: [{ text: "Something else.", goto: "work" }, ...settled] },
      past_work: { say: say(tale.past[t.pick]), options: [{ text: "Something else.", goto: "work" }, ...settled] },
      work_paid: { say: [{ if: { owed: true }, text: say(v.part) }, say(v.square)], options: [{ text: "Something else.", goto: "work" }, ...settled] },
      away: {
        say: [{ if: { below: -10 }, text: say(v.refuse) }, barred, say(v.away)],
        options: [{ text: "Agreed. Pack your things.", if: { opinion: -10, room: true }, do: { join: true, opinion: 2 }, goto: "hired" }, { text: "Not now.", goto: "work" }],
      },
      let_go: {
        say: "You mean that? You'd be sending me off.",
        options: [{ text: "I mean it. Go well.", do: { leave: true }, goto: "gone" }, { text: "No. Stay.", goto: "work" }],
      },
      gone: { say: say(v.gone) },
    },
  };
}
