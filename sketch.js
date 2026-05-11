// 宣告一個變數來儲存攝影機影像
let video;
let faceMesh;
let handPose;
let faces = [];
let hands = [];
// 分開定義 FaceMesh 與 HandPose 的選項，避免 ml5 警告
let faceOptions = { maxFaces: 1, refineLandmarks: false, flipHorizontal: false };
let handOptions = { maxHands: 1, flipHorizontal: false };
let earringImages = [];
let selectedEarringIndex = 0; // 預設顯示款式 1

function preload() {
  // 預載入所有耳環圖片
  // 建議確認資料夾名稱是否為 'pic' (小寫)
  const paths = [
    'pic/acc1_ring.png',
    'pic/acc2_pearl.png',
    'pic/acc3_tassel.png',
    'pic/acc4_jade.png',
    'pic/acc5_phoenix.png'
  ];
  for (let i = 0; i < paths.length; i++) {
    earringImages[i] = loadImage(paths[i], 
      () => console.log(`圖片載入成功: ${paths[i]}`),
      () => console.error(`圖片載入失敗 (404): ${paths[i]}。請檢查專案中是否有 'pic' 資料夾及檔名正確性。`)
    );
  }
}

function setup() {
  // 創建一個全螢幕的畫布
  createCanvas(windowWidth, windowHeight);

  // 啟用攝影機擷取影像
  video = createCapture(VIDEO);

  // 設定擷取影像的解析度為全螢幕寬高的 50%
  if (video) {
    video.size(windowWidth * 0.5, windowHeight * 0.5);
    // 隱藏原始的 video 元素
    video.hide();
  }

  // 設定初始背景
  background('#bde0fe');

  // 初始化 FaceMesh
  faceMesh = ml5.faceMesh(faceOptions, modelLoaded);
  
  // 初始化 HandPose
  handPose = ml5.handPose(handOptions, () => console.log("手勢辨識模型已載入！"));

  // 啟動偵測，並確保 video 成功啟動
  if (video && video.elt) {
    video.elt.onloadedmetadata = () => {
      faceMesh.detectStart(video, gotFaces);
      handPose.detectStart(video, gotHands);
    };
  }
}

function draw() {
  // 每一幀都重新繪製背景，以清除上一幀的影像
  background('#bde0fe');

  // 偵測手指數量以更換耳環款式
  if (hands.length > 0) {
    let hand = hands[0];
    let count = 0;

    // 判定食指、中指、無名指、小指是否伸直
    // 關鍵點索引: 食指(8), 中指(12), 無名指(16), 小指(20)
    // 在 p5.js 中，上方 Y 座標較小，所以 tip.y < joint.y 代表手指向上伸直
    if (hand.keypoints[8] && hand.keypoints[8].y < hand.keypoints[6].y) count++;
    if (hand.keypoints[12] && hand.keypoints[12].y < hand.keypoints[10].y) count++;
    if (hand.keypoints[16] && hand.keypoints[16].y < hand.keypoints[14].y) count++;
    if (hand.keypoints[20] && hand.keypoints[20].y < hand.keypoints[18].y) count++;

    // 大拇指判定 (4): 判斷指尖與手腕 (0) 的距離是否大於關節 (3) 與手腕的距離
    if (hand.keypoints[4] && hand.keypoints[3] && hand.keypoints[0]) {
      let thumbTip = hand.keypoints[4];
      let thumbIP = hand.keypoints[3];
      let wrist = hand.keypoints[0];
      if (dist(thumbTip.x, thumbTip.y, wrist.x, wrist.y) > dist(thumbIP.x, thumbIP.y, wrist.x, wrist.y)) count++;
    }

    // 根據偵測到的手指數量 (1-5)，切換對應的圖片索引 (0-4)
    if (count >= 1 && count <= 5) {
      selectedEarringIndex = count - 1;
    }
  }

  // 確保 video 已經載入並準備好
  if (video && video.loadedmetadata) {
    // 使用 push() 和 pop() 來隔離變換 (transformations)，
    // 這樣它們只會影響到影像的繪製，而不會影響到畫布上的其他元素。
    push();

    // 將繪圖原點移動到畫布的中心
    translate(width / 2, height / 2);

    // 左右翻轉影像。
    // 負的 x 比例因子會導致水平翻轉。
    scale(-1, 1);

    // 繪製攝影機影像。
    // 由於原點在中心且已經翻轉，我們需要將影像的左上角
    // 放在 (-video.width / 2, -video.height / 2) 才能使其在中心顯示。
    image(video, -video.width / 2, -video.height / 2, video.width, video.height);

    // 繪製耳垂圓圈
    if (faces.length > 0) {
      let face = faces[0];
      // MediaPipe FaceMesh 索引: 177 為臉部左側耳垂附近, 401 為右側
      let leftLobe = face.keypoints[177];
      let rightLobe = face.keypoints[401];

      // 切換模式讓圖片中心點對齊座標點
      imageMode(CENTER);
      
      // 取得目前選中的耳環
      let currentEarring = earringImages[selectedEarringIndex];
      
      // 在左右耳垂位置繪製耳環圖片
      if (currentEarring && currentEarring.width > 1) {
        // 設定耳環大小為 50x50，並將中心點放置在耳垂座標上
        image(currentEarring, leftLobe.x - video.width / 2, leftLobe.y - video.height / 2, 50, 50);
        image(currentEarring, rightLobe.x - video.width / 2, rightLobe.y - video.height / 2, 50, 50);
      }
    }

    // 恢復到之前的變換狀態
    pop();
  }
}

// 當視窗大小改變時，重新調整畫布和影像的尺寸
function windowResized() {
  // 檢查 renderer 是否已存在，避免初始化前的錯誤
  if (typeof resizeCanvas === 'function' && (this && this._renderer || window._renderer)) {
    resizeCanvas(windowWidth, windowHeight);
    // 重新設定影像的顯示尺寸為新的全螢幕寬高的 50%
    if (video && video.width > 0 && typeof video.size === 'function') {
      video.size(windowWidth * 0.5, windowHeight * 0.5);
    }
    // 增加 this._renderer 檢查，確保 p5 內部繪圖系統已就緒
    if (this && this._renderer && typeof background === 'function') {
      background('#bde0fe'); 
    }
  }
}

function modelLoaded() {
  console.log("影像辨識模型已載入！");
}

function gotFaces(results) {
  // 將辨識結果儲存到 faces 變數中
  faces = results;
}

function gotHands(results) {
  // 將辨識結果儲存到 hands 變數中
  hands = results;
}
