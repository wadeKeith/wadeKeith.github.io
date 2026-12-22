# Cheng Yin Personal Homepage

Static bilingual personal homepage for `yincheng429.cn`, designed for GitHub Pages.

The English and Chinese versions share a single static page. Visitors can switch languages in the header. The page features first-author work on SimpleMemVLA and DeepThinkVLA, the JustRUA collaboration, and contributions to open-source robotics projects.

The two videos in `assets/research/` are original successful runs from the [SimpleMemVLA release](https://github.com/OpenBMB/SimpleMemVLA/tree/4fbdf70ded1d0556a7141cd1f88ef04f5c0dd27e/assets). The displayed counts cover all trials for each task. Travel photos and video live in `assets/life/`.

## Local preview

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## GitHub Pages deployment

Recommended repository: `wadeKeith.github.io`.

1. Push this directory to GitHub.
2. In GitHub, open `Settings -> Pages`.
3. Set source to `Deploy from a branch`, branch `main`, folder `/`.
4. Custom domain should read `yincheng429.cn`; the `CNAME` file already contains it.

## DNS records

In Aliyun DNS for `yincheng429.cn`, add these records for GitHub Pages:

| Host | Type | Value |
| --- | --- | --- |
| `@` | `A` | `185.199.108.153` |
| `@` | `A` | `185.199.109.153` |
| `@` | `A` | `185.199.110.153` |
| `@` | `A` | `185.199.111.153` |
| `www` | `CNAME` | `wadeKeith.github.io` |

After DNS resolves, enable `Enforce HTTPS` in GitHub Pages.

## Content sources

- GitHub: https://github.com/wadeKeith
- Google Scholar: https://scholar.google.com/citations?user=Qc0js-IAAAAJ&hl=en
- [SimpleMemVLA](https://github.com/OpenBMB/SimpleMemVLA)
- [DeepThinkVLA](https://proceedings.colm.cc/paper_files/paper/2026/hash/9154c470923943f6268a7a9f961f8d66-Abstract-Conference.html)
- [JustRUA](https://zefanw.github.io/JustRUA/)
- Hugging Face: https://huggingface.co/yinchenghust
- ModelScope: https://modelscope.cn/profile/keithyc
- Zhihu: https://www.zhihu.com/people/keith-80-24
