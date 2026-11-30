---
title: Pata
subtitle: Say the way to your home once. Every rider hears it in their own language.
author: Arjun Krishnan
date: November 2026
---

# At a glance

Pata lets a household say the way to their home once, in their own language, and lets every delivery rider hear it turn by turn in theirs. Nobody types, and nobody makes a call. The deck, the code, the video and the live app all describe this same product.

Live app: https://pata-voice.vercel.app. Demo video, under three minutes: https://youtu.be/BdSV5nq1OII. Code: https://github.com/Arjunx156/pata, which starts with `docker compose up` and shows its main screen with no keys.

## Where each judging question is answered

Problem and how many people it affects: chapter 2. Poor addressing costs India 10 to 14 billion dollars a year, and about one crore gig workers find homes for a living.

The solution, and why it is voice-first: chapter 3. Every step is spoken, both ways, across two languages, and there is no step where anyone has to type.

Addressable market: chapter 4. The paying customers are the logistics companies that carry the cost of failed deliveries.

The working build and the code written for it: chapter 5. Six server handlers, schema-checked model output, and a route that lives inside the link.

Third-party dependencies, with cost and availability risks: chapter 6. Gemini, device voices, map tiles, browser APIs and GPS, each with a planned way out.

Go-to-market plan: chapter 7. A four-week pilot in one Kochi ward with targets set in advance, spread through residents' associations, and paid for by logistics companies per lookup.

# The problem

Indians give directions to their homes by speaking them. "Come past the Milma booth, take the lane after the temple, blue gate, second floor, ring the top bell." Nobody types that into an app's instruction box. Everyone says it on the phone, again and again, to every delivery rider, cab driver, plumber, guest and, on the worst day, the ambulance.

The person explaining is often an elderly parent. The person listening is often on a moving bike, new to the city, and does not speak the local language. Both are doing their best, and the call still takes three tries.

This is expensive at national scale. Poor addressing costs India an estimated 10 to 14 billion dollars a year, about half a percent of GDP, according to a study by Delhivery and MIT. The last mile makes up about 30 percent of delivery cost in India, against 10 to 12 percent in countries with structured addresses, and the gap is time spent stopping, calling and asking shopkeepers. Incomplete or inaccurate addresses caused about 45 percent of returned e-commerce orders in 2025-26.

India Post launched DIGIPIN in 2025, a ten-character code for a square of roughly four metres. It pins down where a home is. It does not say how to reach it through unnamed lanes, and it does not speak the rider's language.

Zomato has let customers attach a raw voice note since 2020, which proves the habit is real. That clip stays in the customer's language, is locked inside one app, and has to be heard in full while the rider is stopped.

# The product

The household member walks once from the main road to their gate, describing the way aloud in Malayalam, Hindi, Tamil, Kannada or English. Pata records the audio and the GPS trail together. When they reach the gate, Gemini reads the recording and returns ordered steps, each with the second it was said, and the server pins each landmark on the trail at that second. The last few metres (gate colour, floor, which bell, the dog) are kept apart for the end of the journey.

Pata then reads the route back aloud. The household corrects it by voice: "No, the gate is green", or "step two is the mosque, not the temple". Pata reads the changed step back and asks if it is right. They get one link to share on WhatsApp, or a gate card to print with a QR code. To begin at all, anyone holds one button on the home page and says what they need; Pata answers in their language and opens the right screen.

The rider opens the link and picks the language Pata should speak. Each step plays as they come within 30 metres of its landmark. If they reach a later landmark first, Pata skips ahead and says so. At any point they hold the lower part of the screen and ask aloud: "which gate?", "repeat", "next step". Answers come only from the household's own words, and if the household never said it, Pata says so instead of guessing. Within 50 metres of the gate, Pata speaks the gate, floor and bell.

## Why voice comes first

Directions in India are already spoken; nobody writes them down. The person who knows the way often cannot type them in English, and the person following them cannot read while riding. Speech in, speech out, across two languages, is the only form that works at both ends. In Pata there is no step where anyone has to type.

# Who it is for

The first users are the people who find homes for a living. India had about one crore gig workers in 2024-25, and NITI Aayog projects 2.35 crore by 2029-30. Every one of them loses time and earnings to wrong turns and repeated calls.

The second are households in unnumbered lanes, new layouts and villages, above all the elderly parents who explain the way on the phone to strangers who may not share their language. They record once and stop answering the same call.

Then comes everyone else who visits a home: plumbers, electricians, guests, cab drivers and ambulances. A Pata link needs no app and no platform partnership, so it works for all of them on the first day.

## Addressable market

The value pool is the cost of not finding a home: an estimated 10 to 14 billion dollars a year across India, carried mostly by logistics companies as failed deliveries, returns, rider time and support calls. The paying customers are the companies that carry that cost: e-commerce and courier firms, quick commerce, food delivery and ride hailing. The users who never pay are households, and ambulances.

Pata is useful wherever addresses are landmark-based, which covers most of urban and nearly all of rural India. Its language list grows with the model and voice providers behind it, not with new screens.

# How it works

The app is one installable web app for households and riders alike, with nothing to download from a store. It runs in Chrome on Android and Safari on iPhone.

The recorder uses the browser's MediaRecorder and Geolocation APIs. Each GPS fix is logged against the recording clock. A simple loudness detector drops a provisional pin each time the person starts speaking after a pause, so they can see Pata listening on the map. Ten seconds of silence triggers a spoken nudge. If there is no signal at the end of the walk, the recording is saved on the phone and sent when signal returns.

The server has six small handlers. One turns audio into a route, one applies a spoken correction, one translates the route into the rider's language, one answers a rider's spoken question, one hears what a visitor wants on the home page, and one reports health. Every model call goes through a JSON schema, is validated with Zod, and is retried once with the validation error attached. If a model is rate-limited, overloaded or slower than 20 seconds, the call moves to the next model in its tier. The model never invents coordinates: it says when each landmark was spoken, and code places it on the trail.

The route itself lives in the share link, compressed into the URL fragment, which browsers never send to a server. Recordings are processed and not stored, and Pata keeps no database of home locations. Only people the household sends the link to can open it.

The same code runs two ways. Docker Compose serves the app and API from one Bun process, and it starts and shows its main screen with no keys. Vercel serves the same handlers as functions for the public demo.

# Third-party dependencies and risks

Pata depends on a small number of outside services. Each one has a cost or availability risk, and each has a planned way out.

| Service              | What it does               | Risk                       | Plan                         |
| -------------------- | -------------------------- | -------------------------- | ---------------------------- |
| Gemini API           | Reads recordings, corrections and questions; translates | Free-tier limits; per-token cost at scale; model ids change | Ids in config; Sarvam AI or Bhashini as fallback |
| Device voices        | Speaks each step           | Some desktop browsers lack Malayalam or Kannada | Server-side speech from Sarvam, Bhashini or Gemini |
| Map tiles (OSM)      | Draws the map              | Public servers forbid heavy use | Paid or self-hosted tiles; riders can go by ear alone |
| Browser APIs         | Microphone, GPS, wake lock | A page stops speaking behind another app | A native Android app after the pilot |
| GPS                  | Places landmarks, triggers steps | 10 to 30 metres of drift in narrow lanes | Trigger radius, step order, skip-ahead, "next step" by voice |

Gemini is the largest dependency. On the free tier a pilot of a few hundred households fits comfortably, because each household makes one recording and each rider makes one translation request per language. At scale, translations are cached per route and language, so the cost grows with routes, not with deliveries.

# Go-to-market

Adoption starts where no platform is needed. A WhatsApp link and a QR code on the gate work for cab drivers, couriers, guests, technicians and ambulances from the first day. Households share it the way they already share a location pin.

The first pilot is four weeks in one Kochi ward: 50 households, riders from a local courier and a cloud kitchen, and about 1,000 deliveries, compared against the same riders' deliveries to nearby homes without Pata. It works if direction calls per delivery fall by 70 percent, median time from entering the ward to reaching the gate falls by 30 percent, and address-related failed deliveries halve, with at least 90 percent of steps playing at the right landmark and 85 percent of rider questions answered correctly. The adoption signal is 60 percent of households reusing their link three or more times a month without a reminder.

Residents' associations, apartment security desks and local print shops are the distribution: one printed QR code per gate, one conversation per lane.

The calls saved in the pilot make the case for the business. Households use Pata free. Logistics companies pay per lookup through an API, because every avoided call and failed delivery has a price. Ambulances get it free.

The main risk is that riders live inside Swiggy, Zomato and Uber, and a web page has to stay on screen to keep speaking. That is why the pilot starts outside those apps, and why the next build is a native Android app and a platform API.

# What comes next

Round 3 continues this idea. The next steps are a native Android app that keeps speaking while a delivery app is on screen, optional short links with expiry for households who want them, server-side voices for every language on every device, and the Kochi pilot with real riders and real numbers.

Pata was designed and built by Arjun Krishnan, an AI student at Amrita Vishwa Vidyapeetham, for India Runs on Voice, a hackathon by Scaler and Wispr Flow.

## Try it

The app is live at https://pata-voice.vercel.app, where the sample route plays in any of the five languages. The demo video, under three minutes, is at https://youtu.be/BdSV5nq1OII. The code is at https://github.com/Arjunx156/pata, and `docker compose up` runs it on any machine, with or without a Gemini key.
