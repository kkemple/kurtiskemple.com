import type { Place } from "../photography/places";

export const photographyDescription =
  "Street and portrait photography by Kurtis Kemple. Gallery-featured work exploring urban life, people, and place.";

export interface Photograph {
  file: string;
  title: string;
  alt: string;
  /** Where it was taken. src/photography/places.ts says which pin on the map that is. */
  place: Place;
  /** The month the camera wrote in the file (yyyy-mm); left out where the file has none. */
  taken?: string;
}

/** Position + 1 is the photo ID used by `/photography/<id>/`, so new photographs go at the end. */
export const photographs: readonly Photograph[] = [
  { file: "NZF_5215.jpg", title: "Street Composition", alt: "Street photography composition", place: "Atlanta", taken: "2024-06" },
  { file: "NZF_5372.JPG", title: "Unbothered", alt: "Portrait of a young man in a striped polo, neon signs glowing behind him", place: "Atlanta" },
  { file: "abstract.jpg", title: "Abstract", alt: "Abstract composition of lines and shapes", place: "Virginia Beach", taken: "2024-05" },
  { file: "all-roads-lead-to.jpg", title: "All Roads Lead To", alt: "Roads converging in perspective toward the horizon", place: "San Francisco", taken: "2024-09" },
  { file: "barriers.jpg", title: "Barriers", alt: "Urban barriers and boundaries in the city", place: "Brooklyn", taken: "2024-07" },
  { file: "brooklyn-sunrise.jpg", title: "Brooklyn Sunrise", alt: "Sunrise over the Brooklyn landscape", place: "Brooklyn", taken: "2024-07" },
  { file: "china-town-vibe.jpeg", title: "Chinatown Vibe", alt: "Street scene in Chinatown", place: "San Francisco", taken: "2024-09" },
  { file: "coffee-to-the-people.jpg", title: "Coffee to the People", alt: "Coffee shop street culture", place: "Virginia Beach", taken: "2024-05" },
  { file: "convergence.jpg", title: "Convergence", alt: "Lines and forms coming together", place: "Virginia Beach", taken: "2024-05" },
  { file: "cool-and-collected.jpeg", title: "Cool and Collected", alt: "Portrait of a composed individual", place: "San Francisco", taken: "2024-09" },
  { file: "erin.jpg", title: "Erin", alt: "Portrait of Erin", place: "New York City", taken: "2024-07" },
  { file: "faith.jpg", title: "Faith", alt: "Moment of spiritual reflection", place: "Raleigh", taken: "2024-06" },
  { file: "food-cart.jpg", title: "Food Cart", alt: "Street food vendor scene", place: "Brooklyn", taken: "2024-07" },
  { file: "friends-we-make-along-the-way.jpg", title: "Friends We Make Along the Way", alt: "Candid friendship moment", place: "Atlanta", taken: "2024-06" },
  { file: "headed-home.jpg", title: "Headed Home", alt: "Journey homeward", place: "New York City", taken: "2024-11" },
  { file: "henri.jpg", title: "Henri", alt: "Portrait of Henri", place: "New York City", taken: "2024-07" },
  { file: "hey-now-cowboy.jpg", title: "Hey Now Cowboy", alt: "Western-inspired street portrait", place: "Las Vegas", taken: "2024-12" },
  { file: "ice-with-the-fire.jpg", title: "Ice with the Fire", alt: "Contrast of ice and fire elements", place: "Atlanta", taken: "2024-06" },
  { file: "idk-building-or-something.jpg", title: "Country Roads", alt: "A dump truck parked by a lone metal building in an open field under a heavy sky", place: "Raleigh", taken: "2024-07" },
  { file: "if-we-could-all-be-so-lucky.jpg", title: "If We Could All Be So Lucky", alt: "Fortunate moment captured", place: "Brooklyn", taken: "2024-07" },
  { file: "introspection-records.jpg", title: "Introspection Records", alt: "Music and contemplation", place: "New York City", taken: "2024-07" },
  { file: "joy.jpg", title: "Joy", alt: "Pure expression of happiness", place: "Atlanta", taken: "2024-06" },
  { file: "las-vegas.jpg", title: "Las Vegas", alt: "Vegas street life", place: "Las Vegas", taken: "2024-12" },
  { file: "last-years-war.jpg", title: "Last Year's War", alt: "Reflective urban scene", place: "Hudson Valley", taken: "2024-07" },
  { file: "late-night-eats.jpg", title: "Late Night Eats", alt: "Late night food culture", place: "Brooklyn", taken: "2024-07" },
  { file: "love-of-my-life.jpg", title: "Love of My Life", alt: "Love of My Life", place: "Las Vegas", taken: "2024-12" },
  { file: "mj.jpg", title: "MJ", alt: "Portrait of MJ", place: "New York City", taken: "2024-07" },
  { file: "murica.jpg", title: "Murica", alt: "American street culture", place: "Virginia Beach", taken: "2024-07" },
  { file: "new-friend.jpg", title: "New Friend", alt: "Fresh connection moment", place: "New York City", taken: "2024-11" },
  { file: "nice-day-for-a-walk.jpg", title: "Nice Day for a Walk", alt: "Peaceful walking scene", place: "San Francisco", taken: "2024-09" },
  { file: "nyc-moses.jpg", title: "NYC Moses", alt: "New York character study", place: "New York City", taken: "2024-07" },
  { file: "nyc-smiles.jpg", title: "NYC Smiles", alt: "Happy moment in New York", place: "New York City", taken: "2024-07" },
  { file: "nyc-steam-punk.jpg", title: "NYC Steam Punk", alt: "Alternative culture in NYC", place: "New York City", taken: "2024-11" },
  { file: "old-soul-young-spirit.jpg", title: "Old Soul Young Spirit", alt: "Wise beyond years portrait", place: "San Francisco", taken: "2024-09" },
  { file: "shuffle-shuffle.jpg", title: "Shuffle Shuffle", alt: "Movement and rhythm", place: "New York City", taken: "2024-07" },
  { file: "sunshine.jpg", title: "Sunshine", alt: "Bright, warm moment", place: "Atlanta", taken: "2024-05" },
  { file: "that-70s-pool.jpg", title: "That 70s Pool", alt: "Retro pool scene", place: "Virginia Beach", taken: "2024-05" },
  { file: "the-nights-you-remember.jpg", title: "The Nights You Remember", alt: "Memorable evening moment", place: "Brooklyn", taken: "2024-07" },
  { file: "these-three-suits.jpg", title: "These Three Suits", alt: "Formal wear street style", place: "Atlanta", taken: "2024-06" },
  { file: "tierney.jpg", title: "Tierney", alt: "Portrait of Tierney", place: "New York City", taken: "2024-07" },
  { file: "tougher-than-you-look.jpg", title: "Tougher Than You Look", alt: "Strong character portrait", place: "Virginia Beach", taken: "2024-07" },
  { file: "vegas-street-art.jpg", title: "Vegas Street Art", alt: "Urban art in Las Vegas", place: "Las Vegas", taken: "2024-12" },
  { file: "we-are-what-others-see.jpg", title: "We Are What Others See", alt: "Reflection on perception", place: "Las Vegas", taken: "2024-12" },
  { file: "what-can-i-get-you.jpg", title: "What Can I Get You", alt: "Service industry moment", place: "New York City", taken: "2024-11" },
  { file: "wish-believe.jpg", title: "Wish Believe", alt: "Hope and aspiration", place: "New York City", taken: "2024-07" },
  { file: "youth.jpg", title: "Youth", alt: "Young energy captured", place: "Virginia Beach", taken: "2024-05" },
];
