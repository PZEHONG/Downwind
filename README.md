# 追风少年 · 无尽滑翔

![追风少年掠过山坡](cover.jpg)

一款在 Windows 桌面运行的 WebGL 2 动态壁纸。少年沿着山坡向下滑翔，沿途的草甸、树丛和河谷随飞行距离实时生成。全部素材都在本地，运行时无需联网。

## 在 Lively Wallpaper 中使用

1. 安装并打开 [Lively Wallpaper](https://github.com/lively-community/lively)。
2. 从仓库下载 [Downwind.zip](Downwind.zip)，将压缩包拖入 Lively 窗口。
3. 在图库中选择「追风少年 · 无尽滑翔」。

也可以将仓库下载后解压，用支持 WebGL 2 的浏览器打开 `index.html` 预览。

## 源码和素材

- `flight.js` 管理飞行路线、镜头和渲染。
- `landscape.js` 绘制地形、远山和人物。
- `meadow.js` 生成树丛、野花和草叶。
- `textures.js` 内嵌人物和远景纹理。

人物与远景取自[《追风少年》动态壁纸](https://haowallpaper.com/homeViewLook/17497149466856832)。原素材的再分发授权尚未确认，本仓库用于个人备份。
