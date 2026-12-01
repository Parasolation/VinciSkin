# VinciSkin 完整改造补丁包（自动替换任意已拥有皮肤 + 炫彩大图确认弹窗）

## 上单选人攻略

在国服换肤页开启「选人跟随」。进入选人后，浮窗左侧可挑选自己的皮肤，右侧默认查看上单攻略。窗口边缘可以拖动调整大小，窄窗口会将攻略移到皮肤下方。

- 选择自己的英雄后，先显示主副系符文树和属性碎片。彩色图标为推荐选择。出门装、鞋子和核心装备按顺序显示图标，悬停可查看名称。
- 点击已公开的敌方英雄头像，先显示这名英雄难打和好打的对手。胜率属于当前查看的英雄，每行附有对局场数。自己还没选时也能查看。
- 「我的英雄」可切回自己的配置。遇到摇摆位，可以切换攻略中的位置。
- 统计来自 OP.GG 中文站的全球单双排、翡翠以上样本。查看同一英雄和位置时，半小时内复用已加载的数据。读取失败时可重试，或打开 OP.GG 原页。

## 包含的 4 个改动文件
1. `crates/vinciskin-core/src/static_swap/mod.rs`
   - 新增 `configured_skin()` 与 `overlay_apply_to_slot()`，解除 `skin0` 硬编码，支持替换任意当前选中的已拥有皮肤（含默认皮肤与炫彩）。
2. `src-tauri/src/cn_auto.rs`
   - 选人监听自动读取客户端当前选中的皮肤槽位，并将你在 VinciSkin 中为该英雄设置的目标皮肤写入对应 `skin<编号>.bin`。
3. `src/modules/cn/components/CnSkinGrid.tsx`
   - 点击任意炫彩小图标时弹出大图预览弹窗，完整展示炫彩原图与名称，支持在弹窗内直接切换对比同皮肤下其他炫彩，并提供「取消 / 应用」确认按钮（支持按 Esc 或点击遮罩关闭）。
4. `.github/workflows/build-windows.yml`
   - 免签名 Windows 云端编译工作流，自动移除微软签名配置并编译输出 `.exe` 安装包到 Actions Artifacts。

## 使用步骤
1. Fork `https://github.com/Vinnnnnci/VinciSkin` 到你的 GitHub 账号。
2. 将压缩包中的 4 个文件按相同路径替换/上传到你的 Fork 仓库 `main` 分支。
3. 打开你 Fork 仓库的 **Actions** -> **Build Windows Release (Unsigned)** -> **Run workflow**，编译完成后在页面底部的 **Artifacts** 下载 `VinciSkin-Windows-Release` 即可。
