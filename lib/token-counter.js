#!/usr/bin/env node

/**
 * Token计数器
 * 捕获模型调用的输入/输出tokens并记录
 */

const storageManager = require('./storage-manager.js');
const costCalculator = require('./cost-calculator.js');
const { v4: uuidv4 } = require('uuid');

// Token计数缓存
const tokenCache = new Map();

/**
 * 模型调用前钩子
 * 捕获prompt tokens
 */
function preModelCall(params) {
  try {
    const {
      model,
      sessionId,
      userId,
      prompt
    } = params;

    // 生成调用ID
    const callId = uuidv4();
    
    // 估算prompt tokens（简化版，实际应使用tokenizer）
    const promptTokens = estimateTokens(prompt);
    
    // 缓存调用信息
    tokenCache.set(callId, {
      model,
      sessionId: sessionId || 'unknown',
      userId: userId || 'anonymous',
      startTime: new Date().toISOString(),
      prompt,
      promptTokens,
      callId
    });

    console.log(`📊 模型调用开始: ${model} (${promptTokens} tokens)`);
    
    return { callId, promptTokens };
  } catch (error) {
    console.error('❌ preModelCall失败:', error.message);
    return { callId: null, promptTokens: 0 };
  }
}

/**
 * 模型调用后钩子
 * 捕获completion tokens并计算成本
 */
function postModelCall(params) {
  try {
    const {
      callId,
      response,
      duration = 0
    } = params;

    if (!callId || !tokenCache.has(callId)) {
      console.warn('⚠️ 未找到对应的调用记录:', callId);
      return null;
    }

    const callInfo = tokenCache.get(callId);
    
    // 估算completion tokens
    const completionTokens = estimateTokens(response);
    
    // 计算成本
    const cost = costCalculator.calculateCost(
      callInfo.model,
      callInfo.promptTokens,
      completionTokens
    );

    // 构建完整记录
    const record = {
      timestamp: new Date().toISOString(),
      callId,
      model: callInfo.model,
      sessionId: callInfo.sessionId,
      userId: callInfo.userId,
      prompt: callInfo.prompt,
      response: response,
      promptTokens: callInfo.promptTokens,
      completionTokens,
      totalTokens: callInfo.promptTokens + completionTokens,
      totalCost: cost.totalCost,
      duration: duration,
      costInfo: cost
    };

    // 存储记录
    const storageResult = storageManager.storeTokenRecord(record);
    
    // 清理缓存
    tokenCache.delete(callId);

    console.log(`📊 模型调用完成: ${callInfo.model} ` +
      `(${completionTokens} tokens, $${cost.totalCost.toFixed(6)})`);

    return {
      success: storageResult.success,
      record,
      cost: cost.totalCost
    };
  } catch (error) {
    console.error('❌ postModelCall失败:', error.message);
    return null;
  }
}

/**
 * 估算文本的token数量
 * 简化版实现，实际应使用对应模型的tokenizer
 */
function estimateTokens(text) {
  if (!text) return 0;
  
  // 简单估算：1个中文字符≈1.5个token，1个英文单词≈1个token
  const chineseCount = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const englishCount = (text.match(/[a-zA-Z]+/g) || []).length;
  
  return Math.ceil(chineseCount * 1.5 + englishCount * 0.7);
}

/**
 * 批量处理记录
 */
function batchProcessRecords(records) {
  try {
    const results = [];
    
    records.forEach(record => {
      const cost = costCalculator.calculateCost(
        record.model,
        record.promptTokens,
        record.completionTokens
      );
      
      results.push({
        ...record,
        totalCost: cost.totalCost,
        costInfo: cost
      });
    });
    
    // 批量存储
    storageManager.batchStoreTokenRecords(results);
    
    return { success: true, processedCount: results.length };
  } catch (error) {
    console.error('❌ 批量处理失败:', error.message);
    return { success: false, error: error.message };
  }
}

/**
 * 获取当前调用统计
 */
function getStats() {
  return {
    activeCalls: tokenCache.size,
    cachedCalls: Array.from(tokenCache.values()).map(info => ({
      callId: info.callId,
      model: info.model,
      startTime: info.startTime
    }))
  };
}

/**
 * 清理过期调用
 */
function cleanupExpiredCalls(maxAgeMinutes = 60) {
  const now = new Date();
  const expired = [];
  
  tokenCache.forEach((info, callId) => {
    const age = now - new Date(info.startTime);
    const ageMinutes = age / (1000 * 60);
    
    if (ageMinutes > maxAgeMinutes) {
      expired.push(callId);
      tokenCache.delete(callId);
    }
  });
  
  if (expired.length > 0) {
    console.log(`🧹 清理了 ${expired.length} 个过期调用记录`);
  }
  
  return expired.length;
}

module.exports = {
  preModelCall,
  postModelCall,
  batchProcessRecords,
  getStats,
  cleanupExpiredCalls,
  estimateTokens
};