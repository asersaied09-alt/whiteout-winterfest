# Whiteout

**[Open the Whiteout simulator](https://asersaied09-alt.github.io/whiteout-winterfest/)**

**Where should two warming rooms go before a snowstorm?** I wanted to let people try two answers in the same fictional town and see exactly who gains a seat. In Whiteout you can run the storm twice, change one travel rule and watch the answer change.

![Two winter towns at hour three, with a traveller reaching High Fell in Plan B](qa/evidence/release-desktop.png)

## Run a ten-minute preparedness workshop

[Print the one-page exercise](Whiteout-workshop.pdf). Before opening the simulator, ask pairs to vote on where two four-seat rooms should go. Put both in Millbank or split them between Millbank and High Fell? Predict who gains from a trip. Compare both measures, then vote again at higher demand. Ask what the model misses about getting to a centre.

## Try the experiment in a minute

1. Start paused at hour three. Plan A puts both rooms in Millbank. Plan B moves one to High Fell. Read **Requests met** over six hours first. A serves 85 of 108 and B serves 83. Now compare the least-served district in each plan. A meets 42.9% of its requests and B meets 66.7%.
2. Select **Allow one trip**. Look at High Fell in Plan B. Four local requests use four seats. A fifth seat can take a traveller from Millbank. Over the storm, B now meets 87 requests while A stays at 85. B leads on both measures.
3. Switch demand to **High · 150%**. A serves 95 of 168 and B serves 94. B still has the higher lowest coverage. The trade-off is back.

Try another room placement on the six-point comparison or enter custom weather and demand. Scrub or play the shared clock, select a district for its numerical ledger, and use **Restore original example** to start again. On a phone the town selector changes the map while keeping both plans’ results visible. [Phone view](qa/evidence/release-phone.png)

<details>
<summary>Workshop answer key</summary>

| Access and demand | A met | B met | A lowest | B lowest |
| --- | ---: | ---: | ---: | ---: |
| Local at 100% | 85/108 | 83/108 | 42.9% | 66.7% |
| One trip at 100% | 85/108 | 87/108 | 42.9% | 66.7% |
| One trip at 150% | 95/168 | 94/168 | 27.3% | 42.9% |

In B at hour three, Millbank has four unmet requests. High Fell uses four of five seats locally. The fifth seat can serve one Millbank request. Quay is outside the route and stays at 18/27 over six hours at standard demand. At 150%, High Fell has six local requests for five seats that hour. Other hours can still have spare seats. The model rounds each district’s requests in each hour, which is why the higher total is 168.

</details>

## What the numbers mean

A request is for one seat for one hour. The same resident can request another seat next hour. Both plans have the same total capacity, so serving more requests also means using a larger share of available seats. My chosen fairness measure asks how well the district with the lowest share of fulfilled requests did across all six hours. Neither measure tells us who is most vulnerable. Travel takes place within the hour on one fictional route. This model is for education and cannot guide real emergency decisions. [Model and worked example](SIMULATION_MODEL.md)

## Run or inspect locally

With Python 3, run the following in the project directory and open http://127.0.0.1:3000 in a browser.

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

The site uses HTML, CSS, native JavaScript modules and Canvas 2D. The scenery is drawn in the browser. The simulation requires no accounts, external data or runtime packages. The same model in `src/model.mjs` powers the site and the text experiment. With Node.js 24:

```sh
node demo.mjs --access=shared --demand=150 --hour=3
node --test
```

For browser regression checks, install Python Playwright and Chromium, then run `python3 qa/browser.py`. Set `CHROMIUM` to the browser executable if it differs from /usr/bin/chromium. The checks start a temporary local server.

## Credits

I directed the parallel-town concept, chose to introduce efficiency before fairness, predicted that Quay would still set Plan B’s lowest coverage at standard demand, operated the offline simulator on my Chromebook, recorded the walkthrough and reviewed its presentation. I used ChatGPT for development support, review, captions, music, editing and workshop materials and Codex to implement the model, interface, procedural artwork and automated tests and to help prepare documentation. The town, weather and demand data are fictional.
