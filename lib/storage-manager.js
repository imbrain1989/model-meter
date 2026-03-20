#!/usr/bin/env node

/**
 * 存储管理器
 * 管理token记录的存储、查询和清理
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

class StorageManager {
  constructor() {
    this.dataDir = path.join(__dirname, '../data/tokens');
    this.ensureDataDirectory();
  }

  // 确保数据目录存在
  ensureDataDirectory() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  // 获取当前日期文件名
  getDateFileName(date = new Date()) {
    return date.toISOString().split('T')[0] + '.json';
  }

  // 存储token记录
  storeTokenRecord(record) {
    try {
      // 添加唯一ID和时间戳
      record.id = uuidv4();
      record.timestamp = record.timestamp || new Date().toISOString();
      
      // 按日期存储
      const date = new Date(record.timestamp);
      const fileName = this.getDateFileName(date);
      const filePath = path.join(this.dataDir, fileName);
      
      let records = [];
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8');
        records = JSON.parse(content);
      }
      
      records.push(record);
      fs.writeFileSync(filePath, JSON.stringify(records, null, 2));
      
      return { success: true, recordId: record.id };
    } catch (error) {
      console.error('❌ 存储token记录失败:', error.message);
      return { success: false, error: error.message };
    }
  }

  // 批量存储token记录
  batchStoreTokenRecords(records) {
    try {
      const groupedByDate = {};
      
      records.forEach(record => {
        record.id = uuidv4();
        record.timestamp = record.timestamp || new Date().toISOString();
        
        const date = new Date(record.timestamp);
        const fileName = this.getDateFileName(date);
        
        if (!groupedByDate[fileName]) {
          groupedByDate[fileName] = [];
        }
        groupedByDate[fileName].push(record);
      });
      
      Object.entries(groupedByDate).forEach(([fileName, dayRecords]) => {
        const filePath = path.join(this.dataDir, fileName);
        let existingRecords = [];
        
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, 'utf8');
          existingRecords = JSON.parse(content);
        }
        
        existingRecords.push(...dayRecords);
        fs.writeFileSync(filePath, JSON.stringify(existingRecords, null, 2));
      });
      
      return { success: true, storedCount: records.length };
    } catch (error) {
      console.error('❌ 批量存储token记录失败:', error.message);
      return { success: false, error: error.message };
    }
  }

  // 查询日期范围内的记录
  queryByDateRange(startDate, endDate) {
    try {
      const records = [];
      const currentDate = new Date(startDate);
      
      while (currentDate <= endDate) {
        const fileName = this.getDateFileName(currentDate);
        const filePath = path.join(this.dataDir, fileName);
        
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, 'utf8');
          const dayRecords = JSON.parse(content);
          records.push(...dayRecords);
        }
        
        currentDate.setDate(currentDate.getDate() + 1);
      }
      
      // 按时间戳过滤并排序
      return records
        .filter(record => {
          const recordDate = new Date(record.timestamp);
          return recordDate >= startDate && recordDate <= endDate;
        })
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    } catch (error) {
      console.error('❌ 查询记录失败:', error.message);
      return [];
    }
  }

  // 按模型查询记录
  queryByModel(model, limit = 1000) {
    try {
      const allRecords = [];
      const files = fs.readdirSync(this.dataDir).filter(file => file.endsWith('.json'));
      
      for (const file of files) {
        const filePath = path.join(this.dataDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const records = JSON.parse(content);
        
        const modelRecords = records.filter(record => record.model === model);
        allRecords.push(...modelRecords);
      }
      
      return allRecords.slice(-limit);
    } catch (error) {
      console.error('❌ 按模型查询记录失败:', error.message);
      return [];
    }
  }

  // 按用户查询记录
  queryByUser(userId, limit = 1000) {
    try {
      const allRecords = [];
      const files = fs.readdirSync(this.dataDir).filter(file => file.endsWith('.json'));
      
      for (const file of files) {
        const filePath = path.join(this.dataDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const records = JSON.parse(content);
        
        const userRecords = records.filter(record => record.userId === userId);
        allRecords.push(...userRecords);
      }
      
      return allRecords.slice(-limit);
    } catch (error) {
      console.error('❌ 按用户查询记录失败:', error.message);
      return [];
    }
  }

  // 获取存储统计
  getStorageStats() {
    try {
      const files = fs.readdirSync(this.dataDir).filter(file => file.endsWith('.json'));
      let totalRecords = 0;
      let totalSize = 0;
      const modelStats = {};
      const userStats = {};
      
      files.forEach(file => {
        const filePath = path.join(this.dataDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const records = JSON.parse(content);
        const fileSize = fs.statSync(filePath).size;
        
        totalRecords += records.length;
        totalSize += fileSize;
        
        records.forEach(record => {
          if (!modelStats[record.model]) {
            modelStats[record.model] = 0;
          }
          modelStats[record.model]++;
          
          if (!userStats[record.userId]) {
            userStats[record.userId] = 0;
          }
          userStats[record.userId]++;
        });
      });
      
      return {
        totalRecords,
        totalSize,
        fileCount: files.length,
        modelStats,
        userStats
      };
    } catch (error) {
      console.error('❌ 获取存储统计失败:', error.message);
      return {
        totalRecords: 0,
        totalSize: 0,
        fileCount: 0,
        modelStats: {},
        userStats: {}
      };
    }
  }

  // 清理旧数据
  cleanupOldData(daysToKeep) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
      
      const files = fs.readdirSync(this.dataDir).filter(file => file.endsWith('.json'));
      let cleanedFiles = 0;
      let cleanedRecords = 0;
      
      files.forEach(file => {
        const filePath = path.join(this.dataDir, file);
        const fileDate = new Date(file.replace('.json', ''));
        
        if (fileDate < cutoffDate) {
          const content = fs.readFileSync(filePath, 'utf8');
          const records = JSON.parse(content);
          cleanedRecords += records.length;
          fs.unlinkSync(filePath);
          cleanedFiles++;
        }
      });
      
      return { success: true, cleanedFiles, cleanedRecords };
    } catch (error) {
      console.error('❌ 清理旧数据失败:', error.message);
      return { success: false, error: error.message };
    }
  }

  // 导出数据
  exportData(format = 'json') {
    try {
      const allRecords = [];
      const files = fs.readdirSync(this.dataDir).filter(file => file.endsWith('.json'));
      
      files.forEach(file => {
        const filePath = path.join(this.dataDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const records = JSON.parse(content);
        allRecords.push(...records);
      });
      
      if (format === 'csv') {
        return this.exportToCSV(allRecords);
      } else {
        return JSON.stringify(allRecords, null, 2);
      }
    } catch (error) {
      console.error('❌ 导出数据失败:', error.message);
      return format === 'csv' ? '' : '[]';
    }
  }

  // 导出为CSV
  exportToCSV(records) {
    if (records.length === 0) return '';
    
    const headers = [
      'timestamp', 'model', 'sessionId', 'userId', 
      'promptTokens', 'completionTokens', 'totalTokens', 
      'totalCost', 'duration'
    ];
    
    const csvLines = [headers.join(',')];
    
    records.forEach(record => {
      const values = headers.map(header => {
        const value = record[header] || '';
        return `"${value.toString().replace(/"/g, '""')}"`;
      });
      csvLines.push(values.join(','));
    });
    
    return csvLines.join('\n');
  }
}

// 导出实例
module.exports = new StorageManager();

/**
 * 初始化存储系统
 */
function initialize() {
  console.log('💾 存储系统初始化完成');
  console.log(`📁 数据存储目录: ${module.exports.dataDir}`);
}

module.exports.initialize = initialize;