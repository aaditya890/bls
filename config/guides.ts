// What each treatment page says beyond the one-line menu description. The menu
// itself (names, prices, durations) comes from the database, so nothing here
// repeats a price or a duration. Keep to how a treatment is generally done and
// what a guest should tell us. Leave out promises about health.
export type Guide = {
  about: [string, string];
  suits: string[];
  before: string[];
};

export const guides: Record<string, Guide> = {
  "swedish-massage": {
    about: [
      "Swedish massage is the classic full-body massage, and the one most people picture when they think of a spa. Your therapist uses oil with long gliding strokes, light kneading and slow circles, moving from the back and shoulders down to the legs and feet.",
      "Pressure stays between light and medium unless you ask for something else. If this is your first massage it is an easy place to start, because nothing about it is sudden or intense.",
    ],
    suits: [
      "You have never had a body massage before",
      "You want to unwind without heavy pressure",
      "You carry tension in your neck and shoulders after desk work",
    ],
    before: [
      "Pick the longer session if you want a full-body massage without rushing any area.",
      "Say if you would like an unscented oil.",
      "Tell your therapist about any area you would rather leave out.",
    ],
  },
  "deep-tissue-massage": {
    about: [
      "Deep tissue massage uses slower strokes and firmer pressure than a Swedish massage. Your therapist warms the muscles first, then works along the tight areas with the hands, thumbs and forearms.",
      "You should feel strong pressure but never sharp pain, so speak up and your therapist will ease off. Some people feel a little sore the next day, much as they would after exercise.",
    ],
    suits: [
      "You like firm pressure and find lighter massages too soft",
      "Your back or shoulders feel stiff after long drives or desk work",
      "You train often and your legs feel heavy",
    ],
    before: [
      "Point out the two or three areas that matter most before you begin.",
      "Keep the hour afterwards free so you can take it easy.",
      "Check with your doctor first if you have an injury, take blood thinners or are pregnant.",
    ],
  },
  aromatherapy: {
    about: [
      "An aromatherapy massage pairs gentle, flowing strokes with a scented oil. You choose the fragrance at the start, so it is one you will enjoy for the whole session.",
      "The pace is slow and the pressure light to medium. It is less about working on knots and more about giving you quiet time with a scent you like.",
    ],
    suits: [
      "You find certain scents calming",
      "You want a slow evening after a long day",
      "You prefer a gentle massage to a firm one",
    ],
    before: [
      "Ask to smell the oils before you decide on one.",
      "Tell us about asthma, allergies or sensitive skin when you book.",
      "Skip strong perfume that day so the oil is the only scent you notice.",
    ],
  },
  "relaxation-massage": {
    about: [
      "This is a gentle full-body massage with light pressure and an even rhythm. There is no deep work on knots. The strokes stay smooth and repeat, so there is nothing to brace against.",
      "You do not need to talk or do anything during the session, and it is fine to fall asleep. Your therapist will let you know when it is time to turn over.",
    ],
    suits: [
      "You want to switch off, not work on a sore spot",
      "Firm pressure feels uncomfortable to you",
      "You have been travelling or sleeping badly and want a quiet break",
    ],
    before: [
      "Say if you would like the session to be silent.",
      "Ask for more time on your hands, feet or shoulders if you enjoy that.",
      "You can ask for firmer pressure at any point.",
    ],
  },
  "ayurvedic-massage": {
    about: [
      "This massage follows the style of the traditional Ayurvedic oil massage. Your therapist uses long strokes along the arms and legs and circular strokes around the joints, with a generous amount of oil.",
      "We offer it as a relaxing massage and not as a medical treatment. If you are following a course of treatment with an Ayurvedic doctor, ask them before you book.",
    ],
    suits: [
      "You enjoy a massage with plenty of oil",
      "You would like something rooted in Indian tradition",
      "Your skin feels dry in the cooler months",
    ],
    before: [
      "Ask which oils are available on the day.",
      "Wear loose clothes that you don’t mind getting a little oil on.",
      "Tell us about nut, seed or herb allergies before an oil is chosen.",
    ],
  },
  "potli-massage": {
    about: [
      "A potli is a small cloth bundle filled with herbs. Your therapist warms the bundles, then presses and rolls them along your back, shoulders and legs.",
      "Warmth does much of the work here, so the pressure can stay moderate. You will notice the smell of the herbs as the cloth heats up.",
    ],
    suits: [
      "You enjoy warmth as much as pressure",
      "Cool or rainy weather leaves you feeling stiff",
      "You have tried oil massages and want something different",
    ],
    before: [
      "Say straight away if a bundle feels too hot.",
      "Mention herb allergies or sensitive skin when you book.",
      "Check with your doctor first if you have a fever, broken skin, reduced feeling in any area or are pregnant.",
    ],
  },
  "balinese-massage": {
    about: [
      "Balinese massage comes from the Indonesian island of Bali. It mixes long strokes, kneading, palm and thumb pressure and gentle stretches, so there is more variety than in a Swedish massage.",
      "For pressure, think of it as a step up from Swedish and a step below deep tissue. Your therapist can lean either way once you say what feels good.",
    ],
    suits: [
      "You can’t decide between a gentle massage and a firm one",
      "You enjoy a little stretching",
      "You like a full-body massage that keeps changing",
    ],
    before: [
      "Tell your therapist about any joint that doesn’t stretch comfortably.",
      "Say early on whether you want the pressure lighter or firmer.",
      "Check with your doctor first if you have a recent injury or are pregnant.",
    ],
  },
  "thai-massage": {
    about: [
      "Thai massage is closer to assisted stretching than to an oil massage. Your therapist presses along the muscles with palms, thumbs and body weight, then guides you through slow stretches.",
      "You stay relaxed while the therapist moves you. A good stretch feels strong but comfortable, and you decide how far each one goes.",
    ],
    suits: [
      "You would like to stretch as well as relax",
      "Your hips and lower back feel stiff after sitting for hours",
      "You like an active massage more than a sleepy one",
    ],
    before: [
      "Eat lightly beforehand.",
      "Ask us what to wear when we call to confirm.",
      "Check with your doctor first if you have a back, neck or knee problem, had recent surgery or are pregnant.",
    ],
  },
  "hot-stone-therapy": {
    about: [
      "Smooth stones are warmed and used in two ways during a hot stone massage. Some rest on the body for a few minutes, and others become part of the massage as your therapist glides them along the muscles.",
      "The heat lets the muscles loosen before any pressure is added, so the massage itself can stay slow and gentle.",
    ],
    suits: [
      "You love warmth and usually find spas a little cold",
      "You want your muscles to loosen without firm pressure",
      "You have time for a long, slow session",
    ],
    before: [
      "Say straight away if a stone feels too hot.",
      "Avoid it on sunburnt or freshly waxed skin.",
      "Check with your doctor first if you have diabetes, a heart condition, reduced feeling in any area or are pregnant.",
    ],
  },
  "chocolate-massage": {
    about: [
      "A chocolate massage is mostly about the senses. Your therapist works with a cocoa-scented preparation and slow, sweeping strokes, so the scent stays with you for the whole session.",
      "The pressure is gentle. People often choose it as a treat for themselves or as a gift, more than for a sore back.",
    ],
    suits: [
      "You are planning a birthday or anniversary treat",
      "You enjoy rich, sweet scents",
      "You have tried the classic massages and want something playful",
    ],
    before: [
      "Ask for the ingredients if you have a nut, milk or cocoa allergy.",
      "Allow a few extra minutes afterwards to freshen up.",
      "Tell us when you book if it is a gift for someone else.",
    ],
  },
  "couple-massage": {
    about: [
      "A couple massage lets two people enjoy their session at the same time. Each of you can choose your own pressure, so one can have a light massage while the other has a firm one.",
      "It is an easy way to spend unhurried time together, and a comfortable introduction if one of you has never been to a spa.",
    ],
    suits: [
      "You are celebrating an anniversary or a birthday",
      "You want time together without planning a whole day out",
      "One of you is new to massage and would like company",
    ],
    before: [
      "Book ahead, because two therapists need to be free at the same time.",
      "Tell us each person’s preferred pressure and any sensitivities.",
      "Arrive together so that you can start together.",
    ],
  },
  "four-hand-massage": {
    about: [
      "Two therapists massage you at the same time and keep to one rhythm. While one works on your shoulders, the other may be working on your legs, or both may mirror each other on either side of your back.",
      "With so much happening at once it is hard to follow each movement, and most people soon stop trying. That is a large part of why it feels so relaxing.",
    ],
    suits: [
      "You already enjoy massage and want to try something new",
      "You find it hard to switch off during a regular massage",
      "You are treating yourself or someone else",
    ],
    before: [
      "Book ahead, because two therapists need to be free at the same time.",
      "Agree on the pressure with both therapists before they begin.",
      "Start with a Swedish massage if you have never had a massage before.",
    ],
  },
  "body-polishing": {
    about: [
      "Body polishing is a scrub for the whole body. A gentle exfoliating scrub is worked over the skin in small circles to lift away the dry surface layer, which leaves skin feeling smoother.",
      "It is a skin treatment more than a massage, so expect light, steady movement and not deep pressure on the muscles.",
    ],
    suits: [
      "Your skin feels rough or dry",
      "You have a wedding, a function or a holiday coming up",
      "You would like a change from a massage",
    ],
    before: [
      "Avoid waxing or shaving on the same day.",
      "Wait until sunburn, cuts or irritated skin have healed.",
      "Tell us about any allergy to scrubs, oils or fragrance.",
    ],
  },
  "detox-therapy": {
    about: [
      "The word detox means different things at different spas, so ask us what the session includes before you book. We’ll go through the steps, the products and how the time is spent.",
      "We offer it as a relaxing spa session. It is not a medical treatment and does not replace advice from your doctor.",
    ],
    suits: [
      "You have time for a longer spa session",
      "You have tried our massages and want something different",
      "You would like us to suggest a session and explain it first",
    ],
    before: [
      "Call or WhatsApp us with your questions before you choose a time.",
      "Tell us about skin sensitivities and product allergies.",
      "Check with your doctor first if you are pregnant or being treated for a health condition.",
    ],
  },
  "bliss-relax-package": {
    about: [
      "The Bliss Relax Package puts a massage and a steam session into one visit. The massage takes care of tired muscles, and the steam gives you a warm, quiet spell with nothing to do.",
      "It is the simplest of our packages and a good first one to try.",
    ],
    suits: [
      "You want more than a massage without spending half a day",
      "You enjoy steam",
      "You usually book a massage and would like to add to it",
    ],
    before: [
      "Ask which massage styles you can choose from when we call to confirm.",
      "Drink some water before and after the steam.",
      "Check with your doctor before steam if you have a heart condition, high or low blood pressure or are pregnant.",
    ],
  },
  "bliss-rejuvenate-package": {
    about: [
      "The Bliss Rejuvenate Package adds a body scrub to a massage and steam. The scrub lifts away dry surface skin, so you leave with smoother skin as well as looser muscles.",
      "It works well before a function or a trip, when you would like to look after your skin and have a proper rest in the same visit.",
    ],
    suits: [
      "You have a wedding or a family function coming up",
      "Your skin feels dry or dull",
      "You can set aside a relaxed morning or afternoon",
    ],
    before: [
      "Avoid waxing or shaving on the same day as the scrub.",
      "Drink some water before and after the steam.",
      "Check with your doctor before steam if you have a heart condition, high or low blood pressure or are pregnant.",
    ],
  },
  "bliss-ultimate-package": {
    about: [
      "The Bliss Ultimate Package brings a massage, a body scrub, steam and a facial together in one visit. It is the fullest package on our menu, from head to toe.",
      "Because everything happens in one place, you don’t need to plan separate appointments before a big day. Bring nothing but time.",
    ],
    suits: [
      "You are getting ready for a wedding or a big occasion",
      "You want a facial and a massage on the same day",
      "You are giving someone a proper day off",
    ],
    before: [
      "Tell us about your skin type and anything your face reacts to.",
      "Avoid waxing, shaving or strong skin products for a day before.",
      "Check with your doctor before steam if you have a heart condition, high or low blood pressure or are pregnant.",
    ],
  },
  "silver-package": {
    about: [
      "The Silver Package gives you 4 therapy sessions for one price. It is the smallest of our session packages and an easy way to start visiting regularly.",
      "You settle the price once, then call us when you are ready for your next session.",
    ],
    suits: [
      "You would like to try a regular spa routine",
      "You want a small package to begin with",
      "You already know you will be back",
    ],
    before: [
      "Ask us how long each session is and which therapies you can choose from before you buy.",
      "Call ahead for every visit so we can keep a time for you.",
      "Tell us about injuries, allergies or a health condition before each session.",
    ],
  },
  "gold-package": {
    about: [
      "The Gold Package gives you 8 therapy sessions for one price. It suits a guest who visits often enough to want the next few sessions settled in advance.",
      "With the price taken care of, all that is left is to pick a time and come in.",
    ],
    suits: [
      "You visit us regularly",
      "You want more sessions than the Silver Package",
      "You like to plan your time off ahead",
    ],
    before: [
      "Ask us how long each session is and which therapies you can choose from before you buy.",
      "Call ahead for every visit so we can keep a time for you.",
      "Tell us about injuries, allergies or a health condition before each session.",
    ],
  },
  "platinum-package": {
    about: [
      "The Platinum Package gives you 13 therapy sessions for one price. It is made for guests who treat time at the spa as part of their routine.",
      "Call us before each visit and tell us how you are feeling that day, so your therapist can adjust the pressure.",
    ],
    suits: [
      "The spa is already part of your routine",
      "You want plenty of sessions in hand",
      "You prefer to pay once instead of every visit",
    ],
    before: [
      "Ask us how long each session is and which therapies you can choose from before you buy.",
      "Call ahead for every visit so we can keep a time for you.",
      "Tell us about injuries, allergies or a health condition before each session.",
    ],
  },
  "diamond-package": {
    about: [
      "The Diamond Package gives you 30 therapy sessions for one price. It is for guests who love coming back and want their visits settled well ahead.",
      "Tell your therapist what worked last time and what you would like to change, so each session suits you.",
    ],
    suits: [
      "You visit the spa often",
      "You want many sessions settled at once",
      "You have tried our therapies and know you enjoy them",
    ],
    before: [
      "Ask us how long each session is and which therapies you can choose from before you buy.",
      "Call ahead for every visit so we can keep a time for you.",
      "Tell us about injuries, allergies or a health condition before each session.",
    ],
  },
};

// Groups for the "which one should I book" section under the menu. A treatment
// that is not published is left out, and so is a group with nothing in it.
export const choices = [
  {
    title: "To unwind",
    text: "Light to medium pressure and a slow pace. Start here if it is your first visit.",
    slugs: ["swedish-massage", "relaxation-massage", "aromatherapy"],
  },
  {
    title: "For firm pressure",
    text: "Slower, stronger work on stiff backs and shoulders, or a session with stretching.",
    slugs: ["deep-tissue-massage", "balinese-massage", "thai-massage"],
  },
  {
    title: "For warmth",
    text: "Warm stones, herb bundles or oil, so the pressure itself can stay gentle.",
    slugs: ["hot-stone-therapy", "potli-massage", "ayurvedic-massage"],
  },
  {
    title: "For an occasion",
    text: "Something to share, or several treatments together in one visit.",
    slugs: ["couple-massage", "four-hand-massage", "bliss-ultimate-package"],
  },
];
