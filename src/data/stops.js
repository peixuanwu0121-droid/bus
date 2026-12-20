// 座標尚未由校方核定，先提供校內示意位置與地圖搜尋連結。
module.exports = [
  { id: 'circle', name: '八甲校區圓環', area: '八甲校區', order: 1, note: '校車時刻通常以此站發車時間為基準。', mapQuery: '國立聯合大學八甲校區圓環' },
  { id: 'dorm-10-11', name: '第十／十一宿舍招呼站', area: '八甲校區', order: 2, note: '校內招呼站間不提供短程上下車服務；搭乘前請確認班車行經此站。', mapQuery: '國立聯合大學八甲校區第十宿舍' },
  { id: 'library', name: '圖書館招呼站', area: '八甲校區', order: 3, note: '校內招呼站不提供短程上下車服務。', mapQuery: '國立聯合大學八甲校區圖書館' },
  { id: 'engineering-2', name: '理工二館招呼站', area: '八甲校區', order: 4, note: '路線圖標示為招呼站；校內站間不提供短程上下車服務。', mapQuery: '國立聯合大學八甲校區理工二館' },
  { id: 'ee', name: '電資學院招呼站', area: '八甲校區', order: 5, note: '路線圖標示此站只能下車，不能上車；校內站間不提供短程上下車服務。', mapQuery: '國立聯合大學八甲校區電資學院' },
  { id: 'engineering-1', name: '理工一館招呼站', area: '八甲校區', order: 6, note: '路線圖標示此站只能下車，不能上車；校內站間不提供短程上下車服務。', mapQuery: '國立聯合大學八甲校區理工一館' },
  { id: 'erpingshan-opposite', name: '二坪山校區大門對面', area: '二坪山校區', order: 7, note: '5815 往彎瓦及延長專車相關班次請至大門對面站牌搭乘；5815 往高鐵方向也有從二坪山出發經八甲的班次。', mapQuery: '國立聯合大學二坪山校區大門' },
  { id: 'court', name: '地方法院站', area: '市區', order: 8, note: '延長專車經停地方法院；請以時刻表及站牌標示為準。', mapQuery: '苗栗地方法院' },
  { id: 'nanmiao', name: '南苗站', area: '市區', order: 9, note: '延長專車及 5815 往高鐵方向可經南苗；請選對方向。', mapQuery: '苗栗南苗站' },
  { id: 'train', name: '苗栗火車站前站', area: '市區', order: 10, note: '收休日延長專車如有加開，請以當次學校公告為準。', mapQuery: '苗栗火車站前站' },
  { id: 'hsr', name: '高鐵苗栗站', area: '高鐵特區', order: 11, note: '請確認搭乘 5815 的方向及當日客運班次。', mapQuery: '高鐵苗栗站' }
];

