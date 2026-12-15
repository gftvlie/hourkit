// Shared by the offline demo and the Node CLI.
;(() => {
  const types = {
    guide: {
      label: '主题指南',
      focus: '从第一个问题开始',
      action: '阅读入门指南',
      topics: [
        '第一次尝试要准备什么',
        '如何选择适合自己的方案',
        '常见误区与修正办法',
        '有哪些可以直接使用的工具',
        '哪些情况需要换一种做法',
        '读者最常问的三个问题',
        '本周新增与修订记录',
      ],
      steps: [
        '写下你现在最想解决的一个问题。',
        '对照资料的适用范围和更新时间，选一个可行的方法。',
        '先做一次小规模尝试，记录结果和仍然不清楚的地方。',
      ],
    },
    local: {
      label: '本地服务',
      focus: '先确认服务是否适合你',
      action: '查看准备清单',
      topics: [
        '服务范围与适用人群',
        '第一次咨询的准备清单',
        '怎样比较两份报价',
        '预约前要确认的时间',
        '一个匿名服务案例',
        '临时变更有哪些选择',
        '更新可预约时段与常见问题',
      ],
      steps: [
        '先确定服务项目、所在区域和期望日期。',
        '列出希望包含的工作，以及需要单独报价的项目。',
        '在预约前确认费用范围、可用时间和变更方式。',
      ],
    },
    tools: {
      label: '工具导航',
      focus: '按任务挑选工具',
      action: '查看选用步骤',
      topics: [
        '最先值得试的一个工具',
        '免费版有哪些限制',
        '同一任务的两种做法',
        '如何导出自己的数据',
        '一次完整的上手示例',
        '常用替代方案对比',
        '检查失效链接与价格变化',
      ],
      steps: [
        '写下你要完成的任务和可接受的预算。',
        '用同一份非敏感样本试用候选工具，比较耗时和结果。',
        '确认能否导出成果，以及停止订阅后能否继续使用。',
      ],
    },
    studio: {
      label: '作品集',
      focus: '从需求找到合适的作品',
      action: '查看合作指南',
      topics: [
        '选择一个代表项目',
        '需求与设计约束',
        '从草图到交付的变化',
        '材料和工具选择',
        '怎样写一份合作简报',
        '交付清单与使用范围',
        '本周作品回顾',
      ],
      steps: [
        '挑一个与你的目标相近的项目。',
        '列出喜欢的细节和需要改变的地方。',
        '整理交付格式、使用场景和时间安排，形成一份简短的合作说明。',
      ],
    },
  }
  function draft({
    domain,
    idea,
    name,
    type = 'guide',
    audience = '初次了解这个主题的读者',
    timeZone = 'UTC',
  }) {
    const profile = Object.hasOwn(types, type) && types[type]
    if (!profile) throw Error('请选择 guide、local、tools 或 studio')
    domain = domain?.trim().toLowerCase()
    if (
      !domain ||
      domain.length > 253 ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)
    )
      throw Error('请填写已注册的裸域名，例如 garden.example')
    name = name?.trim() || domain.split('.')[0]
    idea = idea?.trim() || name + ' 的入门资料与常见问题'
    const subject = name + ' · ' + profile.label
    return {
      domain,
      name,
      idea,
      audience,
      timeZone,
      type,
      approved: false,
      headline: idea,
      intro:
        '这份' +
        profile.label +
        '面向' +
        audience +
        '。' +
        profile.focus +
        '，再按下面的步骤逐项核对。',
      action: profile.action,
      steps: [...profile.steps],
      questions: [
        {
          q: '这里适合谁？',
          a:
            '如果你想了解「' +
            idea +
            '」，可以从这份' +
            profile.label +
            '开始。',
        },
        { q: '第一步怎么做？', a: profile.steps[0] },
      ],
      plan: profile.topics.map((topic, i) => ({
        day: i + 1,
        title: name + '｜' + topic,
      })),
      advice: [
        'SEO · 让首页标题同时说明「' +
          subject +
          '」和读者要完成的任务。把「' +
          profile.topics[0] +
          '」做成独立页面并从首页链接。',
        'GEO · 用两句话回答「' +
          profile.topics[1] +
          '」，附原始来源、适用范围和核对日期。避免没有证据的比较和承诺。',
      ],
      posts: [],
    }
  }
  globalThis.HourKit = { types, draft }
})()
