# 🌸 Sakura Anime - Anime Search

A pink, delicate website for searching anime. Find series and movies, filter by genre, check ratings, open details with a trailer link, and save your favorites. Light (pink) and dark (black) themes both keep the drawn sakura branches and falling petals. A floating side menu becomes a bottom bar on phones.

**Author:** Amina Anarbaeva · SCA-25B · College of Ala-Too International University

## 🔗 Links

- **Live Demo:** https://aminoka-play.github.io/sakura-anime/
- **GitHub:** https://github.com/aminoka-play/sakura-anime.git
- **Figma Design:** https://www.figma.com/design/ThwWAdl9pOb0L6XxHjSX4g/%D0%97%D0%A8%D0%9A?node-id=0-1&t=XnXXiahL7AW2H37H-1
- **Presentation:** https://canva.link/hvlex7uuhz45r68

## ✨ Features

- 🔍 Search anime by title
- 🏷️ Genre filter chips (Action, Comedy, Romance, Sci-Fi and more), combined with search
- 🎞️ Type filter (TV, Movie, OVA, ONA, Special)
- ↕️ Sorting: best match, most popular, top rated, newest, A-Z
- 🌸 "Season" button: what is airing right now
- 🎲 "Random" button: a surprise anime for tonight
- ❤️ Favorites saved in the browser (localStorage)
- 🕘 Search history (last 10 searches) with a clear button
- 📄 Details window: poster, score, type, episodes, year, status, genres, synopsis, trailer and AniList links
- ➕ "Next page" pagination without duplicates
- 🌙 Light / dark theme, remembered after reload
- 🔁 Automatic retry when the API says "too many requests"
- ⚠️ Friendly messages for loading, empty results and errors
- 📱 Responsive design for phone, tablet and desktop
- 🌸 Falling petals and sakura branches drawn with SVG (brown branches in both themes)

## 🛠️ Technologies

- HTML5
- CSS3 (variables, Grid, Flexbox, animations)
- JavaScript (fetch, async/await, localStorage)
- SVG for the sakura branches and blossoms
- Poppins and Lora fonts (Google Fonts)

## 🌐 API

**AniList API** (GraphQL) - free, no API key, works for every user.

One endpoint: `POST https://graphql.anilist.co`. We send one GraphQL query with variables (search text, genre, format, sorting, season, page) and get back a list of anime with posters, scores, genres and descriptions. The same query is used for search, genres, "Season" and "Random".

Docs: https://anilist.gitbook.io/anilist-apiv2-docs

## 📁 Project Structure

```
SakuraAnime/
├── index.html
├── style.css
├── script.js
├── logo.png
├── README.md
└── .github/
    └── workflows/
        └── static.yml
```

## 🚀 How to Run

1. Clone the repository:
   ```
   git clone https://github.com/aminoka-play/SakuraAnime.git
   ```
2. Open the folder and double-click `index.html` (or use Live Server in VS Code).
3. That is all - no installation and no API key needed.

## ☁️ Deployment

The site is deployed with **GitHub Pages**. The workflow `.github/workflows/static.yml` publishes the repository on every push to `main`.
In the repository go to **Settings → Pages → Source: GitHub Actions**.

## 🙏 Credits

- Anime data: [AniList API](https://anilist.co/)
- Font: [Poppins](https://fonts.google.com/specimen/Poppins) and [Lora](https://fonts.google.com/specimen/Lora)
