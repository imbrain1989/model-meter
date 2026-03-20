#!/usr/bin/env node

/**
 * 清理大模型流量计旧数据
 */

const fs = require('fs');
const path = require('path');
const { program } = require('commander');

class DataCleanupManager {
  constructor() {
    this.storageManager = require(path.join(__dirname, '../lib/storage-manager.js'));
    this.config = JSON.parse(fs.readFileSync(
      path.join(__dirname, '../config/storage.json'), 'utf8'
    ));
    this.dataDir = path.join(__dirname, '../data/tokens');
  }

  // 清理旧数据
  async cleanup(days = 30) {
    console.log(`🧹 开始清理 ${days} 天前的旧数据...`);
    
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    console.log(`📅 截止日期: ${cutoffDate.toLocaleString('zh-CN')}`);
    
    // 获取需要清理的文件
    const files = await this.findFilesToCleanup(cutoffDate);
    console.log(`📁 找到 ${files.length} 个需要清理的文件`);
    
    if (files.length === 0) {
      console.log('✅ 无需清理，数据目录正常');
      return;
    }

    // 确认清理
    const readline = require('readline').createInterface({
      input: process.stdin,
      output: process.stdout
    });

    const confirm = await new Promise(resolve => {
      readline.question(`⚠️  确认要清理 ${files.length} 个文件吗? (y/N): `, resolve);
    });

    readline.close();

    if (confirm.toLowerCase() !== 'y') {
      console.log('❌ 清理操作已取消');
      return;
    }

    // 执行清理
    let totalFreed = 0;
    let cleanedCount = 0;
    
    for (const file of files) {
      try {
        const stats = fs.statSync(file);
        fs.unlinkSync(file);
        totalFreed += stats.size;
        cleanedCount++;
        
        console.log(`🗑️  已清理: ${path.basename(file)} (${(stats.size / 1024).toFixed(2)} KB)`);
      } catch (error) {
        console.error(`❌ 清理失败 ${file}: ${error.message}`);
      }
    }

    console.log('=' .repeat(50));
    console.log(`✅ 清理完成！`);
    console.log(`📁 清理文件数: ${cleanedCount}`);
    console.log(`💾 释放空间: ${(totalFreed / 1024 / 1024).toFixed(2)} MB`);
    
    // 更新存储统计
    await this.updateStorageStats();
  }

  // 查找需要清理的文件
  async findFilesToCleanup(cutoffDate) {
    const files = [];
    
    if (!fs.existsSync(this.dataDir)) {
      return files;
    }

    const entries = fs.readdirSync(this.dataDir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(this.dataDir, entry.name);
      
      if (entry.isDirectory()) {
        // 递归处理子目录
        const subFiles = await this.findFilesInDirectory(fullPath, cutoffDate);
        files.push(...subFiles);
      } else if (entry.isFile()) {
        // 检查文件修改时间
        const stats = fs.statSync(fullPath);
        if (stats.mtime < cutoffDate) {
          files.push(fullPath);
        }
      }
    }

    return files;
  }

  // 查找目录中的旧文件
  async findFilesInDirectory(dirPath, cutoffDate) {
    const files = [];
    
    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        
        if (entry.isFile()) {
          const stats = fs.statSync(fullPath);
          if (stats.mtime < cutoffDate) {
            files.push(fullPath);
          }
        }
      }
    } catch (error) {
      console.error(`❌ 访问目录失败 ${dirPath}: ${error.message}`);
    }

    return files;
  }

  // 更新存储统计
  async updateStorageStats() {
    console.log('📊 更新存储统计...');
    
    try {
      const stats = await this.storageManager.getStorageStats();
      const statsPath = path.join(this.dataDir, 'storage-stats.json');
      
      fs.writeFileSync(statsPath, JSON.stringify(stats, null, 2));
      console.log('💾 存储统计已更新');
    } catch (error) {
      console.error('❌ 更新存储统计失败:', error.message);
    }
  }

  // 压缩数据文件
  async compressData() {
    console.log('🗜️  开始压缩数据文件...');
    
    try {
      // 这里可以实现数据压缩逻辑
      // 例如：将多个小文件合并，或者使用gzip压缩
      console.log('✅ 数据压缩功能待实现');
    } catch (error) {
      console.error('❌ 数据压缩失败:', error.message);
    }
  }

  // 备份数据
  async backupData(backupPath) {
    console.log(`💾 开始备份数据到 ${backupPath}...`);
    
    try {
      if (!fs.existsSync(backupPath)) {
        fs.mkdirSync(backupPath, { recursive: true });
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFile = path.join(backupPath, `model-meter-backup-${timestamp}.json`);
      
      const data = await this.storageManager.getAllData();
      fs.writeFileSync(backupFile, JSON.stringify(data, null, 2));
      
      console.log(`✅ 备份完成: ${backupFile}`);
      console.log(`📊 备份数据量: ${JSON.stringify(data).length} 字节`);
    } catch (error) {
      console.error('❌ 备份失败:', error.message);
    }
  }
}

// 主函数
async function cleanupData(options) {
  console.log('🔧 大模型流量计数据清理工具');
  console.log('=' .repeat(50));

  try {
    const cleanupManager = new DataCleanupManager();

    // 显示当前存储状态
    console.log('📊 当前存储状态:');
    const stats = await cleanupManager.storageManager.getStorageStats();
    console.log(`   总记录数: ${stats.totalRecords.toLocaleString()}`);
    console.log(`   总文件大小: ${(stats.totalSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   数据保留天数: ${cleanupManager.config.retentionDays}`);
    console.log('');

    if (options.backup) {
      await cleanupManager.backupData(options.backup);
      console.log('');
    }

    if (options.compress) {
      await cleanupManager.compressData();
      console.log('');
    }

    if (options.days) {
      await cleanupManager.cleanup(parseInt(options.days));
    } else if (options.auto) {
      // 自动清理，使用配置中的保留天数
      await cleanupManager.cleanup(cleanupManager.config.retentionDays);
    } else {
      console.log('ℹ️  没有指定清理操作，显示当前配置:');
      console.log(`   自动清理天数: ${cleanupManager.config.retentionDays}`);
      console.log('');
      console.log('💡 使用示例:');
      console.log('   node scripts/cleanup.js --days 30     # 清理30天前数据');
      console.log('   node scripts/cleanup.js --auto        # 自动清理');
      console.log('   node scripts/cleanup.js --backup ./backup  # 先备份再清理');
    }

  } catch (error) {
    console.error('❌ 清理失败:', error.message);
    process.exit(1);
  }
}

// 命令行配置
program
  .name('model-meter-cleanup')
  .description('清理大模型流量计旧数据')
  .option('--days <days>', '清理指定天数前的数据')
  .option('--auto', '使用配置中的自动清理设置')
  .option('--backup <path>', '备份数据到指定路径')
  .option('--compress', '压缩数据文件')
  .action((options) => {
    cleanupData(options);
  });

program.parse();