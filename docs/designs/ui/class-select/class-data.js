const magician = {
  "id": "magician",
  "name": "魔术师",
  "background": null,
  "figure": "stand-in.png",
  "subtitle": "The Magician",
  "accent": "#e6c18c",
  "summary": "每回合掷骰定花色。\n同花色的牌可触发当令效果。",
  "intro": "纸牌掠过指尖，\n现实也跟着换了花色。",
  "hp": 64,
  "draw": 5,
  "relic": {
    "name": "四面骰",
    "effect": "每回合开始正式掷骰，决定当前骰面花色。与骰面同花色的牌可触发自身的当令效果。四灯齐亮后，再正式掷骰或向前结算满轮。"
  },
  "deck": [
    {
      "code": "B1",
      "name": "打击",
      "suit": "",
      "count": 5,
      "cost": 1,
      "text": "造成6点伤害。"
    },
    {
      "code": "B2",
      "name": "防御",
      "suit": "",
      "count": 5,
      "cost": 1,
      "text": "获得5点格挡。"
    },
    {
      "code": "B3",
      "name": "顺风一击",
      "suit": "♠",
      "count": 1,
      "cost": 1,
      "text": "造成6点伤害。当令时改为11点。"
    },
    {
      "code": "B4",
      "name": "起手拨骰",
      "suit": "♣",
      "count": 1,
      "cost": 1,
      "text": "造成4点伤害，指定向前转骰一次。"
    }
  ]
};
