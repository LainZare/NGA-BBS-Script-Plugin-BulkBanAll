// ==UserScript==
// @name         NGA优化摸鱼体验-批量拉黑
// @namespace    https://github.com/kisshang1993/NGA-BBS-Script/tree/master/plugins/BulkBanAll
// @version      1.0.0
// @author       HLD
// @description  批量拉黑当前帖子或列表页出现的所有用户，复用主脚本的黑名单与备注能力
// @license      MIT
// @match        *://bbs.nga.cn/*
// @match        *://ngabbs.com/*
// @match        *://nga.178.com/*
// @match        *://g.nga.cn/*
// @grant        unsafeWindow
// @run-at       document-start
// @inject-into  content
// ==/UserScript==

(function (registerPlugin) {
    'use strict'

    const BulkBanAll = {
        name: 'BulkBanAll',
        title: '批量拉黑',
        desc: '一键拉黑当前帖子或列表页的所有用户，并写入主脚本黑名单',
        version: '1.0.0',
        requires: ['mainScript@4.5.0'],
        settings: [{
            key: 'banDesc',
            title: '批量备注前缀',
            default: '批量拉黑'
        }, {
            key: 'skipExisting',
            title: '跳过已在黑名单的用户',
            default: true
        }],
        initFunc() {
            this.$ = this.mainScript.libs.$
            this.threadUsers = new Map()
            this.formUsers = new Map()
            this.ensurePanel()
            this.bindClicks()
        },
        renderAlwaysFunc() {
            const $panel = this.$('#hld__bulkban_panel')
            if ($panel.length === 0) return
            const isThreads = this.mainScript.isThreads()
            const isForms = this.mainScript.isForms()
            $panel.toggle(isThreads || isForms)
            this.$('#hld__bulkban_threads_btn').toggle(isThreads)
            this.$('#hld__bulkban_forms_btn').toggle(isForms)
        },
        renderThreadsFunc($el) {
            this.ensurePanel()
            const user = this.extractThreadUser($el)
            if (user) this.addUser(this.threadUsers, user)
        },
        renderFormsFunc($el) {
            this.ensurePanel()
            const user = this.extractFormUser($el)
            if (user) this.addUser(this.formUsers, user)
        },
        ensurePanel() {
            if (this.$('#hld__bulkban_panel').length > 0) return
            const $panel = this.$(`
                <div id="hld__bulkban_panel">
                    <button class="hld__bulkban-btn" id="hld__bulkban_threads_btn">拉黑本页所有用户</button>
                    <button class="hld__bulkban-btn" id="hld__bulkban_forms_btn">拉黑本帖所有用户</button>
                </div>
            `)
            this.$('body').append($panel)
        },
        bindClicks() {
            const $ = this.$
            $('body').on('click', '#hld__bulkban_threads_btn', () => this.bulkBan('threads'))
            $('body').on('click', '#hld__bulkban_forms_btn', () => this.bulkBan('forms'))
        },
        extractThreadUser($el) {
            const author = $el.find('.author')
            const uid = (author.attr('href') && author.attr('href').indexOf('uid=') > -1) ? author.attr('href').split('uid=')[1] + '' : ''
            const name = author.text().trim()
            if (!uid && !name) return null
            return {uid, name}
        },
        extractFormUser($el) {
            const $ = this.$
            const uidText = $el.find('[name=uid]').text().trim()
            const uid = uidText ? uidText + '' : ''
            const author = $el.find('.c1 a.author.b').clone()
            author.find('.hld__post-author').remove()
            let name = author.text().trim()
            if (!name) {
                name = $el.find('.author').first().text().trim()
            }
            if (name.endsWith('楼主')) {
                name = name.substring(0, name.length - 2)
            }
            if (!uid && !name) return null
            return {uid, name}
        },
        addUser(map, user) {
            const key = user.uid || user.name
            if (!key) return
            if (map.has(key)) return
            map.set(key, {uid: user.uid || '', name: user.name || ''})
        },
        getBanModule() {
            const markModule = this.mainScript.getModule('MarkAndBan')
            return markModule || null
        },
        bulkBan(type) {
            const markModule = this.getBanModule()
            if (!markModule) {
                this.mainScript.popMsg('未找到黑名单模块，请检查主脚本版本', 'err')
                return
            }
            if (!this.mainScript.setting.normal.markAndBan) {
                this.mainScript.popMsg('请先在设置里开启拉黑/标签功能', 'warn')
                return
            }
            const targetMap = type === 'forms' ? this.formUsers : this.threadUsers
            const users = Array.from(targetMap.values())
            if (users.length === 0) {
                this.mainScript.popMsg('没有可拉黑的用户', 'warn')
                return
            }
            const descPrefix = (this.pluginSettings.banDesc || '').trim()
            const descSuffix = type === 'forms' ? '帖子页' : '列表页'
            let added = 0
            let skipped = 0
            let updated = false
            users.forEach(user => {
                const existing = markModule.getBanUser.call(markModule, user)
                if (existing) {
                    if (this.pluginSettings.skipExisting) {
                        skipped += 1
                        return
                    }
                    if (descPrefix) {
                        existing.desc = `${descPrefix}-${descSuffix}`
                        updated = true
                    }
                    skipped += 1
                    return
                }
                const banUser = {...user}
                if (descPrefix) {
                    banUser.desc = `${descPrefix}-${descSuffix}`
                }
                markModule.setBanUser.call(markModule, banUser)
                added += 1
            })
            if (updated) {
                this.mainScript.setValue('hld__NGA_ban_list', JSON.stringify(markModule.banList))
            }
            this.mainScript.popMsg(`批量拉黑完成，新增 ${added}，跳过 ${skipped}`)
        },
        style: `
            #hld__bulkban_panel{position:fixed;right:12px;bottom:90px;z-index:9999;display:flex;flex-direction:column;gap:6px;}
            #hld__bulkban_panel .hld__bulkban-btn{background:#c0392b;color:#fff;border:none;border-radius:6px;padding:8px 10px;font-size:12px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.2);}
            #hld__bulkban_panel .hld__bulkban-btn:hover{background:#962d22;}
        `
    }

    registerPlugin(BulkBanAll)

})(function(plugin) {
    plugin.meta = GM_info.script
    unsafeWindow.ngaScriptPlugins = unsafeWindow.ngaScriptPlugins || []
    unsafeWindow.ngaScriptPlugins.push(plugin)
})
