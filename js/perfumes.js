/* KALITY — well-known perfumes for the concierge's "a perfume you already love" search.
   One per line: brand | name | other ways people write it | families, strongest first | main notes, as shown.
   Families are the ids in js/concierge.js. The notes are the widely published ones; they only
   place each perfume in a style, so keep them short. To add a perfume, add a line. */
window.KALITY_PERFUMES = `
Dolce & Gabbana | Light Blue | d&g light blue | citrus fruits woods white-flowers musk | lemon, apple, cedar, jasmine, musk
Dolce & Gabbana | Light Blue Pour Homme | d&g light blue men | citrus woods spices musk lavender | grapefruit, mandarin, pepper, rosemary, musk
Dolce & Gabbana | The One | d&g the one women | fruits white-flowers vanilla amber | peach, lychee, lily, vanilla, amber
Dolce & Gabbana | The One for Men | d&g the one men | spices tobacco amber citrus woods | ginger, cardamom, grapefruit, tobacco, amber
Dolce & Gabbana | K | d&g king | citrus lavender woods spices earthy | citrus, sage, geranium, cedar, vetiver
Chanel | No. 5 | n5 number five numero 5 no 5 | white-flowers iris rose woods vanilla | aldehydes, jasmine, rose, iris, sandalwood
Chanel | Coco Mademoiselle | coco chanel | citrus rose earthy white-flowers vanilla musk | orange, rose, jasmine, patchouli, vanilla
Chanel | Chance Eau Tendre | chance | citrus fruits white-flowers musk | grapefruit, quince, jasmine, white musk
Chanel | Bleu de Chanel | blue chanel | citrus woods lavender amber spices | grapefruit, mint, ginger, cedar, amber
Chanel | Allure Homme Sport | allure | citrus aquatic spices musk woods | mandarin, sea notes, pepper, cedar, white musk
Dior | Sauvage | savage christian dior | citrus amber lavender spices woods | bergamot, pepper, lavender, ambroxan
Dior | J'adore | jadore christian dior | white-flowers fruits rose musk | jasmine, ylang-ylang, rose, pear
Dior | Miss Dior | christian dior | rose white-flowers musk citrus earthy | rose, peony, lily-of-the-valley, musk
Dior | Hypnotic Poison | christian dior | vanilla sweet white-flowers musk | almond, vanilla, jasmine, musk
Dior | Homme Intense | christian dior | iris lavender amber woods earthy | iris, lavender, amber, cedar, vetiver
Dior | Fahrenheit | farenheit christian dior | tobacco iris woods earthy spices | violet leaf, leather, cedar, vetiver
Yves Saint Laurent | Libre | ysl | lavender white-flowers vanilla musk citrus | lavender, orange blossom, vanilla, musk
Yves Saint Laurent | Black Opium | ysl | sweet vanilla white-flowers earthy fruits | coffee, vanilla, orange blossom, patchouli
Yves Saint Laurent | Mon Paris | ysl | fruits white-flowers earthy musk | raspberry, pear, white flowers, patchouli
Yves Saint Laurent | Y | ysl y eau de parfum | fruits lavender citrus woods amber | apple, ginger, sage, geranium, amberwood
Yves Saint Laurent | La Nuit de L'Homme | ysl | spices lavender woods earthy | cardamom, lavender, cedar, vetiver
Yves Saint Laurent | L'Homme | ysl lhomme | citrus spices woods earthy lavender | ginger, bergamot, basil, cedar, vetiver
Yves Saint Laurent | Opium | ysl | spices amber white-flowers vanilla earthy | clove, jasmine, amber, vanilla, patchouli
Lancôme | La Vie Est Belle | lancome | iris sweet vanilla white-flowers earthy fruits | iris, praline, vanilla, patchouli, pear
Lancôme | Idôle | idole lancome | rose white-flowers citrus musk | rose, jasmine, bergamot, white musk
Lancôme | Trésor | tresor lancome | rose fruits iris vanilla musk | rose, peach, apricot, heliotrope
Lancôme | Miracle | lancome | fruits white-flowers spices musk amber | lychee, freesia, magnolia, ginger, musk
Lancôme | Hypnôse | hypnose lancome | vanilla white-flowers earthy | passionflower, vanilla, vetiver
Giorgio Armani | Acqua di Giò | aqua di gio armani | aquatic citrus lavender woods musk | sea notes, bergamot, rosemary, cedar, musk
Giorgio Armani | Acqua di Giò Profumo | aqua di gio armani | aquatic amber earthy citrus lavender | sea notes, bergamot, incense, patchouli
Giorgio Armani | Sì | si armani | fruits rose vanilla earthy musk | blackcurrant, rose, vanilla, patchouli
Giorgio Armani | My Way | armani | white-flowers citrus vanilla musk woods | orange blossom, tuberose, bergamot, vanilla
Giorgio Armani | Code | armani code | sweet citrus tobacco woods | bergamot, tonka bean, leather, guaiac wood
Giorgio Armani | Stronger With You | emporio armani | sweet vanilla spices lavender | chestnut, vanilla, cardamom, sage
Giorgio Armani | Stronger With You Intensely | emporio armani | sweet vanilla spices lavender amber | toffee, vanilla, cinnamon, lavender, tonka bean
Versace | Eros | | lavender fruits vanilla sweet woods citrus | mint, green apple, tonka bean, vanilla, cedar
Versace | Eros Flame | | citrus spices woods vanilla earthy lavender | chinotto, pepper, rosemary, patchouli, vanilla
Versace | Dylan Blue | dylan | aquatic citrus amber earthy spices | aquatic notes, grapefruit, ambroxan, patchouli, incense
Versace | Bright Crystal | | fruits white-flowers musk amber | pomegranate, peony, magnolia, musk
Versace | Crystal Noir | | white-flowers spices tropical amber musk | gardenia, ginger, coconut, amber
Versace | Pour Homme | | citrus lavender aquatic amber musk | lemon, bergamot, sage, amber, musk
Versace | Dylan Turquoise | dylan | citrus tropical white-flowers musk woods | lemon, mandarin, guava, jasmine, musk
Paco Rabanne | 1 Million | one million rabanne | spices sweet tobacco amber citrus rose | cinnamon, mandarin, rose, leather, amber
Paco Rabanne | Invictus | rabanne | aquatic citrus woods amber earthy | sea notes, grapefruit, guaiac wood, ambergris
Paco Rabanne | Lady Million | rabanne | citrus fruits white-flowers sweet earthy | raspberry, neroli, orange blossom, honey, patchouli
Paco Rabanne | Olympéa | olympea rabanne | vanilla citrus white-flowers amber woods | salted vanilla, mandarin, jasmine, ambergris
Paco Rabanne | Phantom | rabanne | citrus lavender vanilla woods | lemon, lavender, vanilla, woody notes
Paco Rabanne | Fame | rabanne | tropical white-flowers amber vanilla woods | mango, jasmine, incense, vanilla, sandalwood
Jean Paul Gaultier | Le Male | jpg | lavender vanilla sweet spices woods | mint, lavender, cinnamon, vanilla, tonka bean
Jean Paul Gaultier | Le Male Elixir | jpg | sweet vanilla lavender tobacco | lavender, honey, tonka bean, tobacco, vanilla
Jean Paul Gaultier | Scandal | jpg | sweet white-flowers earthy citrus | honey, gardenia, orange, patchouli
Jean Paul Gaultier | La Belle | jpg | fruits vanilla earthy | pear, vanilla, vetiver
Jean Paul Gaultier | Classique | jpg | white-flowers vanilla rose spices amber | orange blossom, rose, ginger, vanilla
Carolina Herrera | Good Girl | ch | white-flowers sweet vanilla | jasmine, tuberose, tonka bean, cocoa
Carolina Herrera | Bad Boy | ch | spices sweet woods lavender | pepper, sage, cedar, tonka bean, cocoa
Carolina Herrera | 212 VIP Men | ch | citrus spices sweet amber woods | lime, ginger, pepper, tonka bean, amber
Carolina Herrera | 212 VIP Rosé | ch rose | fruits musk woods | pink berries, peach blossom, white musk, woods
Carolina Herrera | 212 Men | ch | citrus lavender musk spices woods | green notes, grapefruit, ginger, musk, sandalwood
Carolina Herrera | CH Men | ch | tobacco vanilla spices amber sweet | grapefruit, saffron, leather, vanilla
Creed | Aventus | | fruits tropical citrus tobacco musk earthy amber | pineapple, blackcurrant, bergamot, birch, musk
Creed | Silver Mountain Water | smw | citrus fruits musk lavender woods | bergamot, green tea, blackcurrant, musk
Creed | Green Irish Tweed | git | lavender iris woods amber | lemon verbena, violet leaf, iris, sandalwood
Tom Ford | Black Orchid | | white-flowers earthy sweet fruits vanilla amber | black orchid, truffle, patchouli, chocolate, vanilla
Tom Ford | Tobacco Vanille | tobacco vanilla | tobacco vanilla spices sweet | tobacco leaf, vanilla, tonka bean, cocoa, spices
Tom Ford | Oud Wood | | oud woods spices vanilla | oud, rosewood, cardamom, sandalwood, vanilla
Tom Ford | Lost Cherry | | fruits sweet spices vanilla woods | cherry, almond, tonka bean, cinnamon
Tom Ford | Ombré Leather | ombre | tobacco spices white-flowers earthy amber | leather, cardamom, jasmine, patchouli, amber
Tom Ford | Neroli Portofino | | citrus white-flowers lavender amber | neroli, bergamot, lemon, orange blossom, amber
Maison Francis Kurkdjian | Baccarat Rouge 540 | mfk br540 | amber spices woods white-flowers sweet | saffron, jasmine, ambergris, cedar
Parfums de Marly | Delina | pdm | rose fruits musk vanilla | rose, lychee, rhubarb, musk, vanilla
Parfums de Marly | Layton | pdm | fruits lavender vanilla spices woods | apple, lavender, vanilla, cardamom, sandalwood
Le Labo | Santal 33 | | woods tobacco iris spices musk | sandalwood, cedar, leather, cardamom, violet
Montale | Arabians Tonka | | sweet oud spices rose amber | tonka bean, oud, saffron, rose, amber
Kilian | Angels' Share | by kilian angels share | sweet spices vanilla woods | cognac, cinnamon, tonka bean, praline, vanilla
Kilian | Love, Don't Be Shy | by kilian love dont be shy | sweet white-flowers vanilla musk | marshmallow, orange blossom, vanilla, musk
Xerjoff | Erba Pura | | citrus fruits musk vanilla amber | orange, lemon, fruits, white musk, vanilla
Nishane | Hacivat | | tropical citrus woods earthy | pineapple, grapefruit, cedar, patchouli, oakmoss
Initio | Oud for Greatness | | oud spices lavender earthy musk | oud, saffron, nutmeg, lavender, musk
Gucci | Bloom | | white-flowers | tuberose, jasmine, rangoon creeper
Gucci | Flora Gorgeous Gardenia | | white-flowers fruits earthy sweet | gardenia, pear blossom, brown sugar, patchouli
Gucci | Guilty | | fruits white-flowers earthy amber citrus | mandarin, pink pepper, lilac, patchouli, amber
Gucci | Guilty Pour Homme | gucci guilty men | citrus lavender woods earthy white-flowers | lemon, lavender, orange blossom, cedar, patchouli
Prada | Paradoxe | paradox | white-flowers amber musk vanilla citrus | neroli, jasmine, amber, musk, vanilla
Prada | Candy | | sweet musk amber | caramel, white musk, benzoin
Prada | L'Homme | prada lhomme | iris citrus amber earthy spices | iris, neroli, amber, patchouli, pepper
Prada | Luna Rossa Carbon | | lavender amber citrus spices earthy | lavender, bergamot, pepper, ambroxan, patchouli
Valentino | Born in Roma Donna | donna born in roma | vanilla white-flowers fruits woods | vanilla, jasmine, blackcurrant, cashmere wood
Valentino | Born in Roma Uomo | uomo born in roma | spices lavender iris woods earthy | ginger, sage, violet leaf, vetiver, woods
Burberry | Goddess | | vanilla lavender sweet | vanilla, lavender, cocoa, ginger
Burberry | Her | | fruits musk sweet amber | strawberry, raspberry, blackberry, musk, amber
Burberry | Hero | | woods citrus spices | cedar, bergamot, juniper, black pepper
Hugo Boss | Boss Bottled | hugo | fruits spices vanilla woods citrus | apple, cinnamon, vanilla, sandalwood
Hugo Boss | Hugo Man | hugo | fruits lavender woods earthy | green apple, mint, lavender, pine, cedar
Calvin Klein | CK One | ck1 | citrus musk rose white-flowers lavender | bergamot, green tea, jasmine, rose, musk
Calvin Klein | Eternity for Men | ck | lavender citrus woods musk | lavender, mandarin, sage, sandalwood
Calvin Klein | Euphoria | ck | fruits white-flowers amber earthy | pomegranate, orchid, amber, patchouli
Calvin Klein | Obsession | ck | amber vanilla spices white-flowers citrus | mandarin, spices, amber, vanilla
Davidoff | Cool Water | coolwater | aquatic lavender woods musk tobacco | sea notes, mint, lavender, oakmoss, musk
Ralph Lauren | Polo Blue | rl | aquatic citrus lavender tobacco musk woods | melon, cucumber, mandarin, basil, suede
Ralph Lauren | Polo Black | rl | tropical citrus lavender earthy sweet | iced mango, lemon, sage, patchouli, tonka bean
Ralph Lauren | Polo Red | rl | citrus fruits spices woods sweet | cranberry, grapefruit, saffron, coffee, woods
Issey Miyake | L'Eau d'Issey | leau dissey | aquatic white-flowers musk woods | lotus, melon, white flowers, musk
Issey Miyake | L'Eau d'Issey Pour Homme | leau dissey men | citrus spices woods aquatic amber | yuzu, nutmeg, cedar, sandalwood, vetiver
Kenzo | Flower by Kenzo | | iris rose musk vanilla | violet, rose, white musk, vanilla
Bvlgari | Man in Black | bulgari | tobacco spices iris sweet | rum, leather, spices, iris, tonka bean
Bvlgari | Aqva Pour Homme | bulgari aqua | aquatic citrus lavender amber | mandarin, sea notes, santolina, amber
Bvlgari | Omnia Crystalline | bulgari | aquatic white-flowers fruits woods musk | bamboo, nashi pear, lotus, woods
Hermès | Terre d'Hermès | terre dhermes hermes | citrus woods earthy spices | orange, pepper, flint, vetiver, cedar
Hermès | Twilly | hermes | spices white-flowers woods | ginger, tuberose, sandalwood
Mugler | Angel | thierry mugler | sweet earthy vanilla fruits | praline, caramel, patchouli, vanilla, red berries
Mugler | Alien | thierry mugler | white-flowers amber woods | jasmine sambac, cashmere wood, amber
Mugler | A*Men | amen angel men thierry mugler | sweet earthy lavender vanilla | coffee, caramel, patchouli, lavender, vanilla
Viktor & Rolf | Flowerbomb | v&r victor flower bomb | white-flowers sweet earthy vanilla rose | jasmine, orchid, rose, vanilla, patchouli
Viktor & Rolf | Spicebomb | v&r victor spice bomb | spices tobacco citrus earthy | cinnamon, pink pepper, tobacco, leather, vetiver
Marc Jacobs | Daisy | | fruits iris white-flowers musk vanilla | strawberry, violet leaf, jasmine, musk
Chloé | Chloé Eau de Parfum | chloe | rose white-flowers fruits woods amber | rose, peony, lychee, magnolia, cedar
Givenchy | L'Interdit | linterdit | white-flowers earthy fruits | tuberose, orange blossom, vetiver, patchouli
Givenchy | Gentleman | | iris lavender earthy tobacco fruits | iris, lavender, pear, patchouli, leather
Givenchy | Irresistible | | rose fruits musk woods | rose, pear, ambrette, white musk
Azzaro | The Most Wanted | wanted | spices sweet woods vanilla | cardamom, toffee, amberwood, vanilla
Azzaro | Chrome | | citrus aquatic musk lavender woods | lemon, neroli, rosemary, musk, cedar
Montblanc | Explorer | mont blanc | citrus earthy amber tobacco woods | bergamot, vetiver, leather, ambroxan, patchouli
Montblanc | Legend | mont blanc | lavender tropical citrus rose woods sweet | lavender, pineapple, bergamot, sandalwood, tonka bean
Jimmy Choo | Jimmy Choo Eau de Parfum | jimmychoo | fruits white-flowers sweet earthy | pear, orchid, toffee, patchouli
Jo Malone | Wood Sage & Sea Salt | wood sage and sea salt | aquatic lavender woods | sea salt, sage, ambrette
Jo Malone | English Pear & Freesia | english pear and freesia | fruits white-flowers earthy musk | pear, freesia, patchouli
Ariana Grande | Cloud | | sweet vanilla tropical lavender musk fruits | lavender, pear, whipped cream, praline, vanilla, coconut
Britney Spears | Fantasy | | fruits sweet white-flowers musk | kiwi, lychee, cupcake, white chocolate, musk
Victoria's Secret | Bombshell | victorias secret vs | fruits citrus white-flowers musk | passion fruit, grapefruit, peony, vanilla orchid
Sol de Janeiro | Cheirosa 62 | brazilian bum bum | sweet vanilla woods | pistachio, almond, salted caramel, vanilla, sandalwood
Lattafa | Khamrah | kamrah | sweet spices vanilla amber woods | cinnamon, dates, praline, vanilla, tonka bean
Lattafa | Asad | | spices tobacco vanilla sweet amber | black pepper, tobacco, coffee, vanilla, amber
Lattafa | Yara | | tropical sweet vanilla iris citrus musk | orchid, heliotrope, tangerine, tropical fruits, vanilla
Lattafa | Oud for Glory | badee al oud bade'e | oud spices lavender earthy musk | saffron, nutmeg, lavender, oud, patchouli
Armaf | Club de Nuit Intense Man | cdnim | fruits tropical citrus tobacco musk amber earthy rose | lemon, pineapple, blackcurrant, birch, musk
Afnan | 9PM | 9 pm | vanilla fruits sweet lavender spices | apple, cinnamon, lavender, vanilla, tonka bean
Rasasi | Hawas | hawas for him | aquatic fruits spices amber musk | apple, cinnamon, sea notes, ambergris, musk
`.trim().split("\n").map((line) => {
  const [brand, name, also, families, notes] = line.split("|").map((s) => s.trim());
  return { brand, name, also, families: families.split(/\s+/), notes };
});
