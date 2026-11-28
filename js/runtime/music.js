let instance;

/**
 * 轻快音效管理器（无背景音乐，含选中、移动、合并音效与静音控制）
 */
export default class Music {
  muted = false;

  constructor() {
    if (instance) return instance;
    instance = this;

    try {
      this.selectAudio = wx.createInnerAudioContext();
      this.selectAudio.volume = 0.55;
      this.selectAudio.src = 'audio/select.wav';

      this.moveAudio = wx.createInnerAudioContext();
      this.moveAudio.volume = 0.6;
      this.moveAudio.src = 'audio/move.wav';

      this.mergeAudio = wx.createInnerAudioContext();
      this.mergeAudio.volume = 0.7;
      this.mergeAudio.src = 'audio/merge.wav';
    } catch (e) {
      // 忽略模拟器不支持时的异常
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playSelect() {
    if (this.muted || !this.selectAudio) return;
    try {
      this.selectAudio.stop();
      this.selectAudio.play();
    } catch (e) {}
  }

  playMove() {
    if (this.muted || !this.moveAudio) return;
    try {
      this.moveAudio.stop();
      this.moveAudio.play();
    } catch (e) {}
  }

  playMerge() {
    if (this.muted || !this.mergeAudio) return;
    try {
      this.mergeAudio.stop();
      this.mergeAudio.play();
    } catch (e) {}
  }
}
