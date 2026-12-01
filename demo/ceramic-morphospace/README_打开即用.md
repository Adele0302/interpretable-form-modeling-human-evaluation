# Ceramic Morphospace · Integrated v2

完整解压，双击 index.html，用 Chrome / Edge 打开。已打包全部三维依赖和223条数据，不需要 Python、Node 或网络。

- 默认播放48秒连续器形演示。空格暂停/继续，Restart film重播，时间条定位。
- Explore / edit：进入交互模式；点击形态空间中的任意样本点，或下拉框选择样本。
- 轮廓上8个节点可左右拖动。下方8个滑块调整相同局部宽度；Overall width调整整体宽高比例。
- Blend toward选择另一个真实样本，Interpolation连续混合。中间形态是计算插值，不是新增实测样本。
- 拖动三维模型旋转，滚轮缩放。Undo撤销，Reset shape恢复当前实测轮廓。Save comparison最多保存6组当前会话方案，可点击恢复。
- Export width CSV导出当前240层曲线；关闭页面不会保留编辑/对比记录，需先导出。
- R隐藏/显示控制区；Fullscreen进入全屏。建议1920×1080浏览器/OBS录屏。E进入编辑模式。
- previous-film/index.html保留之前的单示例描线/扫描版本供参考；新整合版入口为根目录index.html。

## 复用与数据边界

本版直接读取 ceramic_form_lab_stage19_LOCAL_CELADON_20260825.zip 中的 empirical_width_profiles_223.csv、study_data_v19.json，并复用其局部PCHIP插值、形态空间投影、旋转体网格与法线算法。

数据为223条×240层：原225条中排除Ancient_094、Ancient_100，原包排除记录在evidence。没有声称获得缺失的两条原始曲线。页面展示Stage19的shape-only PCA，7PC累计98.611529%；它与论文225条数据的另一套PCA口径不同，不能混用85.12%等结果。

零参数/零混合时使用完整实测宽度曲线，不以8点拟合替代原曲线。局部编辑为原曲线 +（修改后的PCHIP - 原控制点PCHIP），因此保留实测残差。修改极端情况设0.025宽度下限。图形是由宽度构成的左右对称轮廓与旋转体，不是器物原始三维扫描。原数据采样高度0.02–0.98在展示中拉伸到模型全高；口沿和内腔沿用原型的展示几何，不代表实测壁厚。所有宽度/比例指标依据240层曲线。

自动播放的形变是预设参数动画，不是原实验录像；不显示虚构SVR评分或工程求解结果。本版只做研究展示，不替代原实验系统。

## 源码

src/main.js：场景、联动、播放与交互。
src/engine.js：从Stage19提取的插值、投影、网格算法。
src/data.json：完整实测样本与原模型参数。
evidence/：原CSV、PCA参数与排除记录。

已编译app.js可直接离线打开。需要修改后重编译时：npm install，然后npm run build。Three.js许可见THREE_LICENSE.txt。
