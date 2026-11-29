# 썸네일 자동 오려내기 모델

- `u2netp.onnx`: U²-Net 작은 모델(u2netp). 원 저작: Xuebin Qin 외, https://github.com/xuebinqin/U-2-Net (Apache License 2.0)
- ONNX 파일은 rembg 공개 배포본(https://github.com/danielgatis/rembg/releases/tag/v0.0.0)에서 받았다. md5 `8e83ca70e441ab06c318d82300c84806`
- 브라우저 워커(`src/cutout.worker.ts`)에서만 돌고, 사진은 이 기기 밖으로 보내지 않는다.
