## Potions and Food

We are going to change the way potions and food work.  
I want potion recipes to be fixed in the code similar to food recipes. 
We will change which effects show up for potions and food.  

Changes for attributes: 
- Make leaves and herbs separate sections (in almanac and also as attributes)
- Make flowers into two sections, maybe Blossoms and Petals
- Make Berries and fruits into two sections. We need to add some more fruit.
- Add scarcity attribute and show it for each item
- If a foraged item is non-edible show it in the UI when displaying the item (along with color, sort etc..)

Attributes:
  Colour: red, orange, yellow, green, blue, purple, white, brown, dark
  Sort : leaves, herb, blossoms, petals, fruit, berry, root, fungus, sap, nut/seed, bark, seafood, fish, meat, parts
  Habitat: wayside, water, hedges, trees, fields, dead wood 
  Time : dawn, daytime, dusk, night, anytime
  Scarcity: Common, Uncommon, Scarce, Rare  (set based on how many/available item is, difficulty to obtain, time of day)

  Fish sub-categories : small-fry, shellfish, salt-water, fresh-water, prime, waters, time
  Meat sub-categories : game, fowl, farm 
  parts are things gathered from an animal : spider silk, bear claw, rat tail etc..


 Potion Effects:
  - Blows and arrows do extra damage of a specific type (fire, frost, slash)
  - Blows freeze the foe in place 
  - Blows do more damage (damage type based on equipped weapon) not for use with spells
  - Higher critical-hit chance (crit)
  - Attack faster
  - Defense, reduce damage of type or all (fire, frost, slash)
  - Attackers take damage back (thorns)
  - Life drain: some of the damage you deal comes back as HP (drain)
  - Dodge: a chance to avoid a blow or arrow completely
  - Less harm from a creature family: beasts, stone, serpents, mire…
  - Heals HP instantly 
  - HP recovers faster (even in combat)
  - Higher Max HP 
  - Restore ME instantly
  - ME recovers faster 
  - Increase maximum ME 
  - higher magic school levels
  - Spells do more damage (damage type based on spell) does not increase weapon damage
  - Cures ailments (all ailments, or specific ones)
  - Cure potions for stun, root or slow; a potion that clears every ailment

Potion Notes : 
 - Potion effects can be stacked, with different potions, a potion cannot be stacked with itself.
 - Potion duration is shorter than food, around 1min to 3min
 - Potions do not use meat/fish/seafood by category or subcategory.  They can only use a meat/fish/seafood when a specified by name like "Frog legs"
 - Potions sometimes use plant categories like : herb, berry  but usually they call for specific plants
 - Potion recipes are fixed in the code, just like food recipes
 - Potions can have 2-4 ingredients, and the potions with more ingredients have multiple effects or are stronger. 2 ingredients are weak with a single effect,  3 ingredients are 1 strong effect or 2 weak effects , 4 ingredients are 1 very strong effect or  2 strong effects, or 3 weak effects. 
 - Potion strength and duration is increased by scarcity and high cost ingredients.
 - Potions can combine multiple effects, even unrelated ones, so it can prevent fire damage, and add ice damage...  Or it can heal HP and add to magic school of type energy. 
 - Potion effects may be related to an attribute value : eg red=fire, night=stealth, herbs=healing etc.. But there are exceptions, this is not a hard rule
 - One potion can have multiple recipes that make it.
 - Make a lot of new potions, we should have 200 or so potions
 - I want 80% of the combinations with 2 ingredients to make a weak potion, and around 30% of the 3 ingredient combinations to make a 2 effect potion or a stronger potion. 
 - Potions can have variations (weak, regular, strong, long), so "Weak Armor" and "Long Armor" 
 
Food Effects:
  - Restore HP: food always heals over time (20–60s). No food instant heal
  - Steady HP regeneration, which does not work in combat 
  - Skill bonus (sword, bow, axe, toughness, riding, fishing, woodcutting, butchery, foraging, stealth... all skills)
  - Restore ME over time for a limited duration (20-60s)
  - Ward against an ailment: a chance to shrug off poison, bleed, fever, burn, stun, slow or root, or grabs by tongues, webs and roots 
  - A light around you after dark
  - More coin from fallen foes 
  - More XP from fallen foes
  - Walk faster  (with horse, and without horse)
  - Water and mud don't slow you (wade)
  - Harder to notice (detection range)
  
Food Notes:
 - Food effects cannot be stacked, you only get the last one eaten
 - Food effect is longer duration 5-10 min depending on meal
 - Prime dishes give a stronger version of the same effect
 - No Food dishes include non-edible plants/animals, or parts
 - Food dishes often use meat and fish categories and subcategories 
 - Food dishes often use plant categories like herb, flower, berry, root
 - Food recipes are fixed in the code, and don't change
 - I want 90% of combinations including meat or fish to work, and 50% of random combinations with just plants to make a dish.  The use of "any meat" or "any herb" will help with this. 
 
 
