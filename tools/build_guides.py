"""The guides: data/cms/guides.json, one CMS page each (tools/cms-fan.js puts them up).

  python tools/build_guides.py

  how-bridges-work.html     how each kind of bridge stands up, and how to read a condition rating
  bridge-disasters.html     the failures that changed how bridges are built and inspected
  bridge-trips.html         road trips and city walks for bridge lovers
  buying-a-bridge.html      the guide to buying a bridge, and why it is a bad idea
Written by hand here (facts from public records and histories); edit the text below and run this again.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "cms", "guides.json")


def words(h):
    return len(re.sub(r"<[^>]+>", " ", h).split())


GUIDES = []

# --------------------------------------------------------------------------------------------- how bridges work
GUIDES.append(dict(slug="how-bridges-work", title="How bridges work", seo_title="How bridges work: beam, truss, arch, suspension and cable-stayed | Only Bridges",
    seo_description="How every kind of bridge carries its load, from the humble beam to the suspension span, and how to read a bridge's condition rating.",
    html="""
<h1>How bridges work</h1>
<p class="ob-lead">Every bridge solves the same problem: get a load from one side of a gap to the other without falling into it. The load pushes down. The bridge has to turn that push into forces its materials can handle, squeezing (compression) and stretching (tension), and lead them safely into the ground. Each type of bridge is a different answer to that one question.</p>

<h2 id="beam">Beam and girder bridges</h2>
<p>The simplest bridge is a plank over a stream, and most bridges are still planks: <b>beam or girder bridges</b> make up about two thirds of the National Bridge Inventory. When a load presses down on the middle of a beam, its top edge is squeezed and its bottom edge is stretched. That is why steel girders are shaped like an I: the metal sits at the top and bottom, where the forces are, and a thin web joins them. Concrete is strong when squeezed but weak when stretched, so concrete beams carry steel bars in their bottoms, and <b>prestressed</b> beams go further: their steel strands are pulled tight before the concrete sets, so the beam starts life already squeezed and can take far more load before it cracks.</p>
<p>Beams get impractical past a few hundred feet, because they grow so deep and heavy that they mostly carry themselves. Long beam bridges are really many short spans in a row on piers, which is how causeways like Louisiana's Lake Pontchartrain Causeway run for more than twenty miles.</p>

<h2 id="truss">Truss bridges</h2>
<p>A truss is a beam with the unnecessary material taken out. Its triangles of straight members carry pure tension or pure compression, and a triangle can't change shape without a member stretching or buckling, so the whole frame is stiff for its weight. The nineteenth century turned trusses into a science and named them after their patent holders: the <b>Howe</b> truss (wood diagonals in compression, iron verticals in tension), the <b>Pratt</b> (the reverse, ideal for iron and steel), and the <b>Warren</b> (equilateral triangles, no verticals at all). In a <b>through truss</b> the road runs between the trusses; in a <b>deck truss</b> it rides on top.</p>
<p>Trusses carried America's railroads west and became the classic rural steel bridge. Many survive on back roads, and many are now rated poor: old pin connections and floor beams don't always meet today's truck loads.</p>

<h2 id="arch">Arch bridges</h2>
<p>An arch turns a downward load into a sideways push. Every stone in a masonry arch is squeezed against its neighbours, which is perfect for stone and brick, materials that are strong in compression and almost useless in tension. The catch is the push at the ends: an arch needs solid ground or heavy abutments to lean against, or it spreads and falls. Built right, arches last. Roman arches are still carrying traffic after nearly two thousand years, and some of the <a href="oldest-bridges-world.html">oldest bridges in the world</a> are arches.</p>
<p>Modern arches use steel and concrete to leap much farther. In a <b>deck arch</b> the road rides on top; in a <b>through arch</b> the arch rises above the road, which hangs from it; and in a <b>tied arch</b> a deck in tension ties the two ends together, so the arch needs no heavy abutments.</p>

<h2 id="cantilever">Cantilever bridges</h2>
<p>A cantilever is a beam fixed at one end, like a diving board. A cantilever bridge pushes two arms out from opposite piers, each balanced by an arm on the other side, and often drops a short suspended span between their tips. Scotland's Forth Bridge (1890) and Canada's Quebec Bridge, the longest cantilever span in the world, are the famous examples. Cantilevers can be built without falsework standing in the river, which is why they suited deep, busy waters.</p>

<h2 id="suspension">Suspension bridges</h2>
<p>A suspension bridge hangs its deck from two main cables slung over tall towers and anchored into the ground at each end. The cables carry everything in tension, which is what steel wire does best, so suspension bridges hold the longest spans on Earth, more than a mile between towers. The towers carry the cables' weight straight down in compression, and the anchorages hold back an enormous pull.</p>
<p>Their weakness is that they're flexible. Wind can set a light deck moving, and in 1940 it tore apart the first <a href="bridge-disasters.html#tacoma">Tacoma Narrows Bridge</a>. Since then every long suspension bridge is tested in a wind tunnel, and decks are stiffened with deep trusses or shaped like aircraft wings.</p>

<h2 id="cable">Cable-stayed bridges</h2>
<p>A cable-stayed bridge looks like a suspension bridge but works differently: its cables run straight from the towers to the deck, each holding up a piece of it, with no main cable and no huge anchorages. The cables can fan out from the top of the tower or run parallel like harp strings. Cable-stayed bridges are cheaper and quicker to build than suspension bridges for spans up to roughly half a mile, which is why so many new crossings, from France's Millau Viaduct to Boston's Zakim Bridge, are cable-stayed.</p>

<h2 id="movable">Movable bridges</h2>
<p>Where ships need more headroom than a bridge can give, the bridge gets out of the way. A <b>bascule</b> bridge tips its deck up on a counterweighted hinge (London's Tower Bridge is the famous one, and Chicago has dozens). A <b>vertical lift</b> bridge raises its whole span between two towers, like an elevator. A <b>swing</b> bridge turns its span sideways on a central pier. Movable bridges are mechanical machines as well as structures, with motors, gears and operators, which makes them some of the most expensive bridges to run.</p>

<h2 id="covered">Covered bridges</h2>
<p>Why put a roof on a bridge? To keep the rain off its wooden trusses. An uncovered timber bridge might last twenty years; a covered one can last well over a century. Most American covered bridges were built in the nineteenth century, and a few hundred historic ones survive, concentrated in Pennsylvania, Ohio, Indiana, Vermont and Oregon. Find them on our <a href="bridge-trips.html">bridge trips</a>.</p>

<h2 id="culvert">Culverts</h2>
<p>A culvert is a pipe or box under a road that lets a stream through. The National Bridge Inventory counts any culvert with an opening of more than 20 feet along the road as a bridge, which is why about one in six "bridges" in the inventory is a culvert you'd never notice driving over it. They are rated with their own culvert condition score.</p>

<h2 id="ratings">How to read a condition rating</h2>
<p>Every public highway bridge in the United States is inspected, normally every two years, and the inspector scores its three main parts from 9 (excellent) to 0 (failed):</p>
<ul>
<li><b>Deck</b>: the riding surface and the slab under it.</li>
<li><b>Superstructure</b>: the beams, girders, trusses or arches that carry the deck.</li>
<li><b>Substructure</b>: the piers, abutments and foundations.</li>
</ul>
<p>A culvert gets a single culvert score instead. The lowest of those scores sets the bridge's overall condition: 7 or more is <b>good</b>, 5 or 6 is <b>fair</b>, and 4 or less is <b>poor</b>. Poor doesn't mean a bridge is about to fall; a bridge that is unsafe is closed or posted with a lower weight limit. It means significant deterioration that needs repair or replacement. Every bridge record on Only Bridges shows these scores, and the <a href="poor-bridges-by-state.html">state-by-state rankings</a> show where the poor bridges are. Since 1996 we also chart each bridge's condition over thirty years of inspections.</p>
"""))

# --------------------------------------------------------------------------------------------- disasters
GUIDES.append(dict(slug="bridge-disasters", title="Bridge disasters and what they taught us", seo_title="Bridge disasters and what they taught us | Only Bridges",
    seo_description="The bridge collapses that changed engineering: the Tay Bridge, Quebec, Tacoma Narrows, the Silver Bridge, I-35W, Genoa and the Key Bridge, and the lessons each one left.",
    html="""
<h1>Bridge disasters and what they taught us</h1>
<p class="ob-lead">Bridge engineering is written in its failures. Almost every rule an engineer follows today, from how wind is tested to how often a bridge is inspected, can be traced to a collapse and to the people who died in it. These are the disasters that changed how the world builds and looks after its bridges.</p>

<h2 id="tay">The Tay Bridge, Scotland, 1879</h2>
<p>On the stormy night of 28 December 1879, the central spans of the new Tay Bridge at Dundee collapsed as a train crossed, and the train fell into the estuary. About 75 people are thought to have died; none survived. The inquiry found that the bridge had not been designed for the force of the wind, that its cast-iron parts were poorly made, and that maintenance was lax. The lesson, that wind loads must be calculated and designed for, shaped British engineering for a generation, and the next great Scottish bridge, the Forth Bridge, was built to be visibly, massively strong.</p>

<h2 id="quebec">The Quebec Bridge, Canada, 1907 and 1916</h2>
<p>On 29 August 1907, the south arm of the half-built Quebec Bridge over the St. Lawrence collapsed, killing 75 workers. The engineers had underestimated the bridge's own weight, and the lower chords buckled; warnings that the members were bending went unheeded. Rebuilt to a heavier design, the bridge lost its centre span during lifting in 1916, killing 13 more. It finally opened in 1917 and is still the longest cantilever span in the world. In Canada, engineers receive an iron ring when they graduate, a tradition often linked to the disaster as a reminder of their responsibility.</p>

<h2 id="tacoma">Tacoma Narrows, Washington, 1940</h2>
<p>"Galloping Gertie" was slender, light and elegant, and it moved in the wind from the day it opened. On 7 November 1940, in a steady wind of about 40 miles an hour, its deck began to twist violently, and it tore apart within the hour. Nobody died except a dog left in a car. The collapse, caught on film, taught engineers about aeroelastic flutter: a structure can feed on the wind's energy and shake itself apart. Since then, every major suspension bridge has been tested as a model in a wind tunnel, and decks are stiffened or shaped so the wind flows past without pumping them.</p>

<h2 id="silver">The Silver Bridge, Ohio River, 1967</h2>
<p>On 15 December 1967, at rush hour, the Silver Bridge between Point Pleasant, West Virginia, and Kanauga, Ohio, collapsed into the river, and 46 people died. The cause was a crack, just a tenth of an inch deep, in one eyebar of the chain that held the bridge up. With no redundancy, one cracked link brought down the whole span. The disaster led directly to the National Bridge Inspection Standards of 1971: every public highway bridge in the United States must be inspected regularly, normally every two years, and its condition recorded. That record is the <a href="directory.html">National Bridge Inventory</a> this site is built on.</p>

<h2 id="skyway">The Sunshine Skyway, Florida, 1980</h2>
<p>On 9 May 1980, in a blinding squall, the freighter <i>Summit Venture</i> struck a pier of the Sunshine Skyway over Tampa Bay, and more than 1,200 feet of the southbound span fell into the water. Thirty-five people died, most of them on a Greyhound bus. The replacement bridge, opened in 1987, is surrounded by massive concrete bumpers, called dolphins, that keep ships away from its piers, and pier protection became a standard part of designing bridges over shipping lanes.</p>

<h2 id="schoharie">Schoharie Creek, New York, 1987</h2>
<p>On 5 April 1987, during a spring flood, the New York State Thruway bridge over Schoharie Creek collapsed, and 10 people died. Floodwater had scoured away the soil under one pier's footing until it toppled. Scour, the river quietly digging out a bridge's foundations, turned out to be the most common cause of bridge failures in the United States, and every bridge over water now has to be evaluated for scour risk.</p>

<h2 id="i35w">The I-35W bridge, Minneapolis, 2007</h2>
<p>On 1 August 2007, the I-35W bridge over the Mississippi collapsed at rush hour. Thirteen people died and 145 were injured. Investigators found that gusset plates, the steel plates joining the truss members, had been designed too thin when the bridge was built in the 1960s, and that decades of added weight, including construction materials stacked on the deck that day, pushed them past their limit. The disaster led to new rules for checking gusset plates and to a national debate about the condition of America's bridges.</p>

<h2 id="genoa">The Morandi Bridge, Genoa, 2018</h2>
<p>On 14 August 2018, during a downpour, a section of the Polcevera viaduct in Genoa, known as the Morandi Bridge after its designer, collapsed, and 43 people died. Its unusual concrete-encased stay cables made the steel inside hard to inspect, and corrosion had been eating at them for years. Italy rebuilt the crossing in under two years, and the collapse prompted inspections of concrete bridges across Europe.</p>

<h2 id="key">The Francis Scott Key Bridge, Baltimore, 2024</h2>
<p>In the early hours of 26 March 2024, the container ship <i>Dali</i> lost power and struck a pier of the Key Bridge. The main spans collapsed within seconds. A mayday from the ship let police stop traffic, but six road workers on the bridge died. The bridge had no protection able to stop a ship that size, and the disaster renewed the lesson of the Sunshine Skyway: ships have grown enormously since many bridges were built, and their piers need protecting.</p>

<h2 id="lessons">What they add up to</h2>
<ul>
<li><b>Design for the forces you can't see:</b> wind, resonance and the bridge's own weight.</li>
<li><b>Build in redundancy</b>, so that one failed part doesn't bring down the whole bridge.</li>
<li><b>Inspect, record and act:</b> since 1971, every American highway bridge has a record, and you can read each one here.</li>
<li><b>Watch the water</b>, both the river scouring the foundations and the ships passing the piers.</li>
</ul>
<p>See which bridges are rated poor today in the <a href="poor-bridges-by-state.html">rankings</a>, and talk about them in the <a href="forum.html?cat=condition">forum</a>.</p>
"""))

# --------------------------------------------------------------------------------------------- trips
GUIDES.append(dict(slug="bridge-trips", title="Bridge trips", seo_title="Bridge trips: road trips and city walks for bridge lovers | Only Bridges",
    seo_description="Covered-bridge loops in Iowa, Indiana, Vermont and Pennsylvania, the bridge cities of Pittsburgh, Portland and New York, the Overseas Highway, and Europe's great bridge walks.",
    html="""
<h1>Bridge trips</h1>
<p class="ob-lead">Some people travel for beaches. These trips are for people who travel for bridges: covered-bridge loops down country roads, cities built across rivers, and a highway that hops across the sea. Open <a href="near.html">Bridges near me</a> when you arrive to find every bridge around you, and add each one you cross to your <a href="passport.html">bridge passport</a>.</p>

<h2 id="madison">The covered bridges of Madison County, Iowa</h2>
<p>Made famous by a novel and a film, Madison County keeps six of its nineteenth-century covered bridges, including the Roseman and Holliwell bridges, along gravel roads around Winterset. A loop takes an unhurried day, and the county holds a covered bridge festival every autumn. The bridges are low, red and roofed: Iowa's county engineers built them with roofs to make their timbers last.</p>

<h2 id="parke">Parke County, Indiana</h2>
<p>Parke County calls itself the Covered Bridge Capital of the World, with about 31 covered bridges, more than any other county in the country. Marked driving routes link them, and in October the Covered Bridge Festival turns the county into one big fair.</p>

<h2 id="vermont">Vermont</h2>
<p>Vermont has about a hundred covered bridges, more for its size than any other state. Route 100 down the middle of the state passes many of them; don't miss the Cornish-Windsor Bridge over the Connecticut River to New Hampshire, one of the longest wooden covered bridges in the United States, or the clusters around Woodstock and Montgomery.</p>

<h2 id="lancaster">Lancaster County, Pennsylvania</h2>
<p>Pennsylvania has more historic covered bridges than any other state, and Lancaster County alone keeps around two dozen, set among Amish farms. Many are still open to traffic, so expect to share them with a horse and buggy.</p>

<h2 id="pittsburgh">Pittsburgh, Pennsylvania</h2>
<p>Pittsburgh's three rivers and steep valleys give it more bridges than almost any city on Earth: the city counts 446 of them. Walk across the "Three Sisters", the near-identical yellow suspension bridges over the Allegheny named for Roberto Clemente, Andy Warhol and Rachel Carson, then ride the Duquesne Incline for the view over all of them.</p>

<h2 id="portland">Portland, Oregon</h2>
<p>"Bridgetown" has a dozen bridges across the Willamette in a few miles, and almost every type is represented: the Steel Bridge (a double-deck vertical lift), the Hawthorne (the oldest operating vertical lift bridge in the United States), the Broadway bascule, the arched Fremont, the suspension St. Johns and Tilikum Crossing, a cable-stayed bridge that carries trains, buses, bikes and people but no cars. Walk the riverside loop across the Steel Bridge and the Hawthorne.</p>

<h2 id="nyc">New York City</h2>
<p>Walk the Brooklyn Bridge (1883) at sunrise before the crowds, then cross the Manhattan and Williamsburg bridges on foot or by bike. Ride to the George Washington Bridge for the Hudson, and see the Verrazzano-Narrows, once the longest suspension span in the world, from the Brooklyn shore. Several of these bridges have live cameras on our <a href="webcams.html">webcams page</a>.</p>

<h2 id="bay">San Francisco Bay</h2>
<p>The Golden Gate is the most photographed bridge in the world; walk it from the south end, then catch it from the Marin Headlands. The Bay Bridge's eastern span is a self-anchored suspension bridge, the largest of its kind, and the San Mateo and Richmond-San Rafael bridges skim low across the bay.</p>

<h2 id="keys">The Overseas Highway, Florida</h2>
<p>US 1 runs about 113 miles from the mainland to Key West across 42 bridges, including the Seven Mile Bridge. Beside it stands the old Seven Mile Bridge, built for Henry Flagler's railroad, part of which has been restored for walking and cycling out to Pigeon Key.</p>

<h2 id="europe">Europe's great bridge walks</h2>
<ul>
<li><b>Prague</b>: the Charles Bridge (begun 1357), lined with baroque statues; go at dawn.</li>
<li><b>Florence</b>: the Ponte Vecchio, with jewellers' shops built along it, the only Florentine bridge the retreating Germans spared in 1944.</li>
<li><b>Venice</b>: the Rialto, the Accademia and the Bridge of Sighs, among the city's more than four hundred bridges.</li>
<li><b>Mostar</b>: the Stari Most, destroyed in 1993 and rebuilt in 2004; watch the divers leap from it.</li>
<li><b>Paris</b>: walk the Seine from the Pont Neuf, the city's oldest standing bridge despite its name, to the gilded Pont Alexandre III.</li>
<li><b>London</b>: Tower Bridge's walkways, then the Millennium Bridge to St Paul's.</li>
<li><b>Scotland</b>: see the Forth Bridge, the Forth Road Bridge and the Queensferry Crossing, three centuries of engineering side by side.</li>
<li><b>Southern France</b>: the Roman Pont du Gard and, an hour away, the Millau Viaduct, the tallest bridge in the world.</li>
</ul>
<p>Planning your own trip? Share it in the forum's <a href="forum.html?cat=trips">road trips</a> section.</p>
"""))

# --------------------------------------------------------------------------------------------- buying a bridge
GUIDES.append(dict(slug="buying-a-bridge", title="How to buy a bridge, and why you shouldn't", seo_title="How to buy a bridge, and why it's a bad idea | Only Bridges",
    seo_description="Yes, you can buy a real bridge. Here's how it works, what it really costs, the cons to avoid, and why owning a bridge is almost always a bad idea.",
    html="""
<h1>How to buy a bridge, and why you shouldn't</h1>
<p class="ob-lead">"If you believe that, I've got a bridge to sell you." For more than a century, selling a bridge has been the textbook example of a con. Yet real bridges really are bought and sold, sometimes for a dollar. This is the guide to how it works, what it really costs, how to spot the scams, and why, for almost everyone, owning a bridge is a terrible idea.</p>

<h2 id="con">The oldest con in the book</h2>
<p>The phrase comes from real swindlers. In the late nineteenth and early twentieth centuries, con men in New York sold the Brooklyn Bridge, more than once, to newly arrived immigrants. The most famous was George C. Parker, who is said to have sold it repeatedly, along with the Statue of Liberty, Madison Square Garden and Grant's Tomb. His pitch was simple: the buyer would set up a booth and collect tolls. Police reportedly had to remove buyers from the bridge as they tried to put up their toll gates. Parker was eventually convicted of fraud and sentenced in 1928 to life in Sing Sing, where he died in 1936.</p>
<p>The Brooklyn Bridge has always belonged to the City of New York. It has never been for sale, and it isn't now. Neither is any other public bridge that carries a public road: governments don't sell bridges in active service to private buyers. If anyone offers you one, you've learned the first lesson of this guide.</p>

<h2 id="real">When bridges really are sold</h2>
<p>Real bridge sales do happen, in a few situations.</p>
<p><b>A whole bridge, moved somewhere else.</b> The most famous sale in history is London Bridge. By the 1960s the 1831 granite bridge across the Thames was sinking under modern traffic, and the City of London put it up for sale. In 1968 the American businessman Robert P. McCulloch bought it for about $2.46 million. The facing stones were numbered, shipped to the United States and rebuilt over a concrete core at Lake Havasu City, Arizona, where the bridge reopened in 1971 over a channel dug for it. The popular story that McCulloch thought he was buying Tower Bridge is a myth that he always denied. It worked: London Bridge became one of Arizona's biggest tourist attractions. But it cost far more than the purchase price to move and rebuild, and it was a promotion for a new town, not a normal purchase.</p>
<p><b>Historic bridges offered for reuse.</b> This is how most private people end up owning a bridge. Under federal law, when a state replaces a historic bridge using federal money, it must first offer the old bridge to anyone, a town, a park, a nonprofit or a private person, who will take it and preserve it. Many states run "historic bridge marketing" programs that list available bridges, often old steel trusses, sometimes for a nominal sum like a dollar. The state may even pay the new owner up to what it would have cost to demolish the bridge. The bridge can be preserved where it stands, if it is taken out of road service, or moved to a new site.</p>
<p><b>Private bridges on private land.</b> Farm bridges, footbridges, bridges on private roads and old railroad bridges sometimes change hands along with the land they sit on, or as salvage when a railway is abandoned.</p>
<p><b>Toll bridges.</b> A handful of bridges in the United States are privately owned and run as businesses. The best known is the Ambassador Bridge between Detroit and Windsor, Ontario, owned for decades by the Moroun family's Detroit International Bridge Company. These are multimillion-dollar infrastructure businesses, regulated on both sides of the border, and they rarely come up for sale.</p>

<h2 id="how">How to actually buy one</h2>
<p>If you're still determined, here's the honest path.</p>
<ul>
<li><b>Find a bridge.</b> Check your state department of transportation's historic bridge marketing list, or contact its cultural resources or historic bridge office. Historic preservation groups and county engineers know which old bridges are due to be replaced. On Only Bridges, the directory's historic filter and each record's condition rating will show you old bridges rated poor, the usual candidates for replacement.</li>
<li><b>Decide where it will live.</b> Most marketed bridges must be moved. You need land, often on both banks of a creek, and the right to build there.</li>
<li><b>Apply.</b> States usually ask for a proposal: where the bridge will go, how you'll move and restore it, how you'll keep its historic character, and proof that you can pay to do it.</li>
<li><b>Sign the agreement.</b> You will agree to maintain the bridge, preserve its historic features and take on all legal and financial responsibility for it. That last clause is the one that matters.</li>
<li><b>Move it.</b> A steel truss is unbolted or cut into sections, trucked or barged, and reassembled on new abutments. That means engineers, cranes, permits and contractors.</li>
</ul>

<h2 id="cost">What it really costs</h2>
<p>The price tag is the cheapest part. A bridge offered for one dollar can easily cost hundreds of thousands, sometimes millions, before anyone walks across it.</p>
<ul>
<li><b>Engineering.</b> You'll need a structural engineer to assess the bridge, design its new foundations and check that it can carry whatever you intend to put on it.</li>
<li><b>Moving.</b> Dismantling, transporting and reassembling a truss means heavy cranes and specialist crews. Big spans may need oversize-load permits, police escorts or barges.</li>
<li><b>Foundations.</b> New abutments and piers, built to hold the bridge and to survive floods, are often the single largest cost.</li>
<li><b>Lead paint.</b> Most old steel bridges are coated in lead-based paint. Blasting it off safely, with containment and proper disposal, is slow and expensive.</li>
<li><b>Repairs.</b> The reason the bridge was replaced is usually that parts of it were worn out. Rusted floor beams, cracked stringers, rotten timber decks and worn pins all need replacing.</li>
<li><b>Permits.</b> Building over a stream can need permits for work in the waterway and the floodplain, and possibly an environmental review. Over a navigable river, federal agencies get involved and the rules get much stricter.</li>
<li><b>Insurance.</b> If anyone other than you will set foot on it, you need liability insurance, and insurers are wary of old bridges.</li>
</ul>

<h2 id="forever">The costs that never end</h2>
<p>A bridge doesn't stop costing money once it's up. Steel rusts and needs repainting every couple of decades. Timber decks rot. Bearings seize. Floods scour out foundations, and debris piles against piers. Ice and road salt eat at everything. Public bridges are inspected every two years by trained inspectors for a reason: bridges deteriorate constantly, and small problems become large ones. As a private owner, nobody will inspect your bridge for you, and you are responsible for everything that happens on it and to it.</p>
<p>Then there's liability. If a visitor trips on a loose plank, a child climbs the truss, or a flood carries your bridge downstream into someone else's, the claims come to you. If the bridge sits over a public waterway, it may also have to stay out of the way of boats and floodwater, and the authorities can require you to fix or remove it at your expense.</p>

<h2 id="scams">How to spot a bridge scam</h2>
<p>Real bridge sales are slow, public and full of paperwork. Be suspicious of any offer that has:</p>
<ul>
<li>a bridge that carries a public road, or is famous, or is still in use; governments don't sell those;</li>
<li>a seller who wants money fast, in cash, gift cards, cryptocurrency or a wire transfer;</li>
<li>promised income from tolls, rent or advertising;</li>
<li>no paperwork from the government agency that owns the bridge, no deed and no agreement listing your responsibilities;</li>
<li>a seller who can't prove they own it. Check with the state department of transportation or the county, and look the bridge up in the National Bridge Inventory: its record names the owner.</li>
</ul>

<h2 id="questions">Ten questions to answer before you say yes</h2>
<p>If a real, legitimate bridge is on offer, sit down with an engineer, a lawyer and your insurer and answer these first. If any answer is "I don't know", you're not ready.</p>
<ul>
<li><b>What will it cost, all in?</b> Not the price, but moving, foundations, paint removal, repairs and permits, with a contingency of at least a quarter on top, because old bridges hide surprises.</li>
<li><b>Where will it go, exactly?</b> Who owns both banks, and do you have the right to build abutments there?</li>
<li><b>What's under it?</b> A dry gully, a creek that floods every spring, or a river with boats? Each brings different rules and risks.</li>
<li><b>What will cross it?</b> Walkers only, a lawn tractor, a car, a fire engine? The answer decides how much strengthening the bridge needs, and a fire engine weighs a great deal.</li>
<li><b>Who will inspect it?</b> Hire an engineer to look at it regularly, and budget for it every year, forever.</li>
<li><b>Who will paint it, and when?</b> A steel truss typically needs a new coating system every twenty to thirty years.</li>
<li><b>What does the agreement require?</b> Historic bridge agreements can restrict what you may change and require you to keep the bridge's character. Read every clause.</li>
<li><b>What happens if you sell the land?</b> The bridge and its obligations usually go with it, which can make the property harder to sell.</li>
<li><b>What happens if it fails?</b> If a flood carries it away, are you liable for the damage it does downstream, and can you afford to remove the wreck?</li>
<li><b>Would a new footbridge be cheaper?</b> Very often, a prefabricated modern footbridge costs a fraction of moving and restoring an old one. Buy the old one only if you want the old one.</li>
</ul>

<h2 id="owners">What owners really do with them</h2>
<p>People who succeed with a second-hand bridge almost always give it a modest job. The most common is a footbridge or trail crossing: a historic truss that once carried trucks now carries walkers and cyclists, a load it can take for another century with ordinary care. Parks and golf courses use them for paths and carts. Farms use them for light vehicles. A few become event spaces, wedding backdrops or the centrepiece of a garden. Almost none carry public traffic again, because bringing an old bridge up to modern highway standards costs more than building a new one.</p>
<p>The happiest owners describe their bridge the way people describe a classic car or an old wooden boat: a labour of love that costs money every year, gives no financial return and makes them smile every time they cross it. If that sounds like you, go in with your eyes open. If you were hoping for an investment, keep your money.</p>

<h2 id="why">Why it's almost always a bad idea</h2>
<p>Put it together. A bridge is a structure built to carry heavy loads over hazards, and it needs constant, expensive care to keep doing it. As a private owner you take on the moving costs, the repair costs, the painting, the inspections, the floods, the permits and every injury on it, in return for a bridge that usually leads from your field to your other field. Bridges don't earn money unless they carry traffic someone will pay to cross, and the bridges that do are not for sale.</p>
<p>There are good reasons to save an old bridge: a historic truss becomes a trail crossing in a park, a covered bridge is kept for a town's festival, a family keeps the bridge to its farm. But the people who do it well are usually towns, parks and preservation groups with grants, engineers and volunteers. They do it for love of the bridge, knowing it will never pay for itself.</p>

<h2 id="instead">What to do instead</h2>
<ul>
<li><b>Adopt one in spirit.</b> Find a historic bridge near you on <a href="near.html">Bridges near me</a>, photograph it, share it in its gallery and add it to your <a href="passport.html">passport</a>.</li>
<li><b>Help save one.</b> Historic bridge groups and local historical societies raise money to restore old bridges as footpaths. Volunteering beats owning.</li>
<li><b>Speak up.</b> When your state plans to replace a historic bridge, there is usually a public comment period. Ask whether it can be marketed for reuse.</li>
<li><b>Talk bridges.</b> Our <a href="forum.html">forum</a> is full of people who love them as much as you do, and none of them is trying to sell you one.</li>
</ul>
<p>And if somebody offers you the Brooklyn Bridge, you now know exactly what to say.</p>
"""))


def main():
    for g in GUIDES:
        g["html"] = '<div class="ob-list-page ob-guide">' + g["html"].strip() + "</div>"
        print(g["slug"], words(g["html"]), "words")
    json.dump(GUIDES, open(OUT, "w", encoding="utf-8"), ensure_ascii=False)


if __name__ == "__main__":
    main()
