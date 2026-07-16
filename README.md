# KOINOT AI — 3D Cinematic Portfolio

A stunning, WebGL-powered portfolio website featuring interactive 3D space visualization, multi-language support, and smooth scroll-driven animations. Built entirely with vanilla HTML/CSS/JavaScript and Three.js.

**Live Demo:** [davronumrzoqov.github.io/gallaktus](https://davronumrzoqov.github.io/gallaktus)

---

## ✨ Features

### Core Experience
- **3D WebGL Space Scene** — Procedurally generated planets, nebulae, asteroids, and cosmic particles
- **Scroll-Driven Navigation** — Smooth camera movement through 7 portfolio sections tied to scroll progress
- **Custom Cursor** — Animated targeting reticle (desktop only)
- **HUD Elements** — Real-time system status display synchronized with scroll position
- **Smooth Intro Animation** — Loader sequence with intro reveal on page load

### Portfolio Sections
1. **Hero** — Eye-catching entrance with role cycling
2. **About** — Bio information with interactive panels
3. **Skills** — Orbiting skill chips with bobbing animation
4. **Projects** — Portfolio showcase with project descriptions and tech tags
5. **Timeline** — Professional experience and milestones
6. **Achievements** — Notable accomplishments with emoji icons
7. **Contact** — Multi-channel contact form with Formspree integration

### Accessibility & Performance
- ✅ **Reduced Motion Support** — Respects `prefers-reduced-motion` OS setting
- ✅ **Mobile Optimized** — Responsive design at 360px, 480px, 768px, 1440px+ breakpoints
- ✅ **Auto WebGL Scaling** — Particle counts reduced on mobile devices
- ✅ **Lighthouse Score 90+** — Font preload, lazy-loading optimizations
- ✅ **Semantic HTML** — Proper h1-h6 hierarchy for SEO
- ✅ **Meta Tags** — OpenGraph, Twitter Card, JSON-LD structured data

### Multi-Language Support
- 🇬🇧 **English (EN)**
- 🇺🇿 **Uzbek (UZ)**
- 🇷🇺 **Russian (RU)**

All content dynamically switches with seamless language transitions.

---

## 🛠 Technology Stack

| Layer | Technology |
|-------|-----------|
| **3D Rendering** | [Three.js](https://threejs.org/) |
| **Animations** | [GSAP](https://greensock.com/gsap/) with ScrollTrigger |
| **Styling** | CSS3 with Custom Properties (CSS Variables) |
| **Form Handling** | [Formspree](https://formspree.io/) (backend-less) |
| **Bundler** | ES6 modules with import statements |
| **Deployment** | GitHub Pages (static hosting) |

### Browser Support
- ✅ Chrome/Edge 90+
- ✅ Firefox 88+
- ✅ Safari 14+
- ✅ Mobile browsers (iOS Safari, Chrome Mobile)

**Note:** WebGL required for 3D scene; falls back gracefully on unsupported devices.

---

## 🎨 Design Highlights

### Color System
- **Primary:** Deep void background (`#05060d`) with neon blue accents (`#5b8cff`)
- **Secondary:** Purple (`#a06bff`) and gold (`#e8c468`) highlights
- **Text:** Light white (`#f4f6ff`) on dark backgrounds, dim gray for secondary text
- **Glassmorphic Panels** — Semi-transparent UI with backdrop blur

All colors defined as CSS variables in `:root` for easy theme customization.

### Visual Effects
- **Procedural Shaders** — Vertex/fragment shaders for nebulae, dust, blackholes
- **Particle Systems** — Optimized for low-end devices
- **Smooth Easing** — Power-based easing functions for natural motion
- **Ambient Light** — Realistic scene lighting with point lights

---

## 📦 Installation & Local Setup

### Prerequisites
- Node.js 16+ (for build/dev server)
- Git
- Modern web browser

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/davronumrzoqov/gallaktus.git
   cd gallaktus
   ```

2. **Install dependencies** (if using a build setup)
   ```bash
   npm install
   ```

3. **Start local dev server**
   ```bash
   npm run dev
   # Or use any static server:
   python -m http.server 8000
   # Visit http://localhost:8000
   ```

4. **Build for production** (if bundling)
   ```bash
   npm run build
   ```

### Project Structure
```
gallaktus/
├── index.html           # Main entry point with all meta tags
├── 404.html             # GitHub Pages error page
├── sitemap.xml          # Search engine sitemap
├── robots.txt           # Search engine directives
├── README.md            # This file
├── css/
│   └── style.css        # All styling with media queries
├── js/
│   ├── script.js        # Main application & Three.js engine
│   └── three.module.js  # Three.js library (from CDN or bundled)
└── assets/              # (Optional) Images, icons, etc.
```

---

## 🚀 Deployment to GitHub Pages

### Method 1: Automatic Deployment (Recommended)

1. **Enable GitHub Pages** in repository settings:
   - Go to Settings → Pages
   - Select `main` branch as source
   - Choose `/ (root)` directory

2. **Push changes to main branch**
   ```bash
   git push origin main
   ```

3. **GitHub Actions will automatically deploy** (wait ~2 minutes)

### Method 2: Manual Deployment

1. **Build if needed**
   ```bash
   npm run build
   ```

2. **Push to `gh-pages` branch**
   ```bash
   git subtree push --prefix dist origin gh-pages
   ```

### Post-Deployment Verification

- ✅ Visit `https://davronumrzoqov.github.io/gallaktus/`
- ✅ Test all links work with relative paths (e.g., `/gallaktus/css/style.css`)
- ✅ Verify 404.html appears on unknown routes
- ✅ Check meta tags in browser DevTools or using [og:og debugger](https://ogp.me/)
- ✅ Test with Google's [Mobile-Friendly Test](https://search.google.com/test/mobile-friendly)
- ✅ Run Lighthouse audit: DevTools → Lighthouse → Generate report

---

## 📱 Responsive Design Breakpoints

| Device | Width | Optimization |
|--------|-------|--------------|
| **Ultra-small phones** | 360px | Minimal padding, large touch targets |
| **Mobile phones** | 480px | Single-column layout, disabled WebGL |
| **Tablets** | 768px | 2-column grids, optimized touch spacing |
| **Desktop** | 1440px+ | Full immersive experience, WebGL enabled |

**Mobile Behavior:**
- WebGL canvas hidden on `width < 900px`
- Custom cursor disabled
- Particle counts reduced to 6 meteors + 400 dust
- HUD elements hidden
- Touch-friendly form inputs

---

## ⚡ Performance Optimization Details

### Current Optimizations
1. **Font Preload** — Renders fonts before CSS loads (prevents FOUT)
2. **WebGL Pixel Ratio Scaling** — Desktop: 2, Mobile: 1
3. **Particle Count Reduction** — 73% fewer particles on mobile
4. **GSAP ScrollTrigger Caching** — Refreshed on load only
5. **Lazy-Loaded Images** — (if added in future)
6. **Reduced Motion Compliance** — 0.1x animation speed for accessibility users

### Lighthouse Score Target
- ⚡ **Performance:** 90+ (font preload, minimal CLS, fast LCP)
- ♿ **Accessibility:** 95+ (semantic HTML, ARIA labels, color contrast)
- 📋 **Best Practices:** 95+ (no mixed content, valid HTML)
- 🔍 **SEO:** 100 (meta tags, structured data, mobile-friendly)

### Future Optimizations
- Implement Service Worker for offline support
- Add HTTP/2 Server Push for critical assets
- Compress images with WebP format
- Consider static site generation for faster builds

---

## 🎮 Customization Guide

### Changing Theme Colors
Edit CSS variables in `css/style.css` (lines 1-12):
```css
:root {
  --void: #05060d;        /* Background */
  --blue: #5b8cff;        /* Primary accent */
  --purple: #a06bff;      /* Secondary accent */
  --gold: #e8c468;        /* Highlight */
  /* ... more variables ... */
}
```

### Adding Content
1. **Update i18n object** in `js/script.js` (lines 1050-1240)
2. **Add HTML elements** in `index.html` for new sections
3. **Create GSAP animations** in script.js for scroll reveals
4. **Update SpaceEngine camera path** for new section heights

### Modifying Intro Animation
See `playIntro()` function in `js/script.js` (line 746). GSAP timeline controls reveal sequence.

### Adjusting WebGL Quality
In `SpaceEngine` constructor (`js/script.js`, line 91):
- Change `this.meteorCount` for asteroid density
- Modify `this.dustCount` for particle effects
- Adjust shader parameters for visual intensity

---

## 📊 Analytics & SEO

### Sitemap
- Automatically generated at `/sitemap.xml`
- Includes image namespace for portfolio thumbnails
- Submitted to Google Search Console

### Meta Tags
All present in `index.html`:
- ✅ OpenGraph (og:title, og:description, og:image, og:url)
- ✅ Twitter Card (twitter:card, twitter:title, twitter:description)
- ✅ JSON-LD Person schema with contact info
- ✅ robots.txt allowing all search engines

### Google Analytics (Optional)
To add tracking:
```html
<!-- Add this to <head> in index.html -->
<script async src="https://www.googletagmanager.com/gtag/js?id=GA_ID"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'GA_ID');
</script>
```

---

## 🐛 Troubleshooting

### Black Screen on Mobile
- Check if WebGL canvas is disabled (`display: none` at `width < 900px`)
- Enable developer console and check for JavaScript errors
- Verify Three.js library is loaded

### Form Not Submitting
- Verify Formspree form ID in `index.html` action attribute
- Check browser console for CORS errors
- Ensure form input names match: `name`, `email`, `message`

### Animations Not Smooth
- Disable animations in DevTools Performance → check frame rate
- Reduce `meteorCount` and `dustCount` in SpaceEngine
- Check if device has `prefers-reduced-motion: reduce` enabled

### Language Not Switching
- Verify language buttons have `data-lang` attribute
- Check `currentLang` variable in console
- Confirm i18n object has all keys for selected language

### Links Not Working on GitHub Pages
- Ensure relative paths start with `/gallaktus/`
- Verify file names match exactly (case-sensitive on Linux servers)
- Clear browser cache (Ctrl+Shift+Delete)

---

## 📄 License

This project is open source and available under the **MIT License**. Feel free to fork, modify, and use for your own portfolio!

---

## 🤝 Contributing

Found a bug or have a suggestion? 

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📞 Contact & Social

- **Email** — davronbekumrzoqov6@gmail.com
- **Telegram** — [@davronumrzoqov](https://t.me/davronumrzoqov)
- **GitHub** — [@davronumrzoqov](https://github.com/davronumrzoqov)
- **LinkedIn** — [Davron Umrzoqov](https://www.linkedin.com/in/davronbek-umrzoqov-b1a842394/)

---

## 🎯 Future Roadmap

- [ ] Add project demo videos or interactive WebGL previews
- [ ] Implement blog section with markdown support
- [ ] Add dark/light theme toggle
- [ ] Create mobile app wrapper (React Native)
- [ ] Add newsletter subscription feature
- [ ] Implement PWA support (offline mode, install prompt)
- [ ] Add multi-page navigation (separate About, Projects pages)
- [ ] Create API endpoint for project data (optional backend)

---

**Built with passion and Three.js** ✨  
*Last updated: 2024*
