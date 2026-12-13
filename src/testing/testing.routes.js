const express = require('express');
const { randomUUID } = require('node:crypto');
const db = require('./testingClient');

const router = express.Router();

router.use(express.json({ limit: '10kb' }));

// Iniciar uma sessão de avaliação
router.post('/sessions', async (req, res) => {
    try {
        const { participant_name, consent } = req.body || {};

        if (
            typeof participant_name !== 'string' ||
            participant_name.trim().length < 2 ||
            participant_name.trim().length > 150
        ) {
            return res.status(400).json({
                error: 'Informe um nome válido.'
            });
        }

        if (consent !== true) {
            return res.status(400).json({
                error: 'O consentimento é obrigatório.'
            });
        }

        const { data, error } = await db
            .from('testing_sessions')
            .insert({
                participant_name: participant_name.trim(),
                participant_code: 'P-' + randomUUID(),
                consent: true,
                consent_version: '2.0',
                started_at: new Date().toISOString(),
                status: 'iniciado'
            })
            .select('id, participant_code, started_at')
            .single();

        if (error) {
            console.error('Erro Supabase:', error.code);
            return res.status(500).json({
                error: 'Não foi possível registrar a sessão.'
            });
        }

        // Registra o início da avaliação
        const { error: logError } = await db
            .from('testing_logs')
            .insert({
                session_id: data.id,
                event_type: 'session_started',
                page: '/avaliacao',
                action: 'Iniciou a avaliação',
                duration_seconds: 0
            });

        if (logError) {
            console.error('Erro ao registrar log:', logError.code);
        }

        return res.status(201).json({
            success: true,
            session: data
        });

    } catch (error) {
        console.error('Erro ao iniciar sessão.');

        return res.status(500).json({
            error: 'Erro interno do servidor.'
        });
    }
});

// Registrar navegação durante a avaliação
router.post('/logs', async (req, res) => {
        
    try {
        const {
            session_id,
            participant_code,
            event_type,
            page,
            duration_seconds,
            action
        } = req.body || {};
        const paginasPermitidas = [
            '/dashboard',
            '/materiais',
            '/pomodoro',
            '/chat',
            '/perfil'
        ];
        const acoesPermitidas = {
            '/pomodoro': [
                'timer_started',
                'timer_paused',
                'timer_reset',
                'timer_completed',
                'mode_focus',
                'mode_short_break',
                'mode_long_break',
                'sound_changed',
                'task_added',
                'task_completed',
                'task_uncompleted',
                'task_deleted'
            ],
            '/materiais': [
                'upload_modal_opened',
                'upload_modal_closed',
                'material_search_attempted',
                'material_filter_changed',
                'material_file_selected',
                'material_upload_attempted',
                'material_download_attempted'
            ],

            '/chat': [
                'room_selected',
                'room_create_modal_opened',
                'room_created',
                'room_joined',
                'room_left',
                'message_sent',
                'chat_file_selected',
                'chat_file_shared',
                'chat_file_access_attempted',
                'chat_pomodoro_attempted'
            ],

            '/dashboard': [
                'dashboard_home_clicked',
                'dashboard_chat_clicked',
                'dashboard_materials_clicked',
                'dashboard_pomodoro_clicked',
                'dashboard_study_rooms_clicked',
                'dashboard_pomodoro_shortcut_clicked',
                'dashboard_all_materials_clicked',
                'dashboard_material_access_attempted',
                'dashboard_match_attempted',
                'profile_menu_opened',
                'profile_access_clicked',
                'settings_attempted',
                'logout_attempted'
            ],

            '/perfil': [
                'profile_menu_opened',
                'profile_edit_opened',
                'profile_edit_closed',
                'profile_save_attempted',
                'profile_saved',
                'profile_tag_added',
                'profile_tag_removed',
                'profile_study_goal_changed',
                'profile_group_format_changed',
                'profile_preferences_saved',
                'profile_privacy_changed',
                'profile_privacy_saved',
                'profile_settings_attempted',
                'profile_logout_attempted',
                'profile_save_failed'
            ],

        };

        const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (
            typeof session_id !== 'string' ||
            !uuidRegex.test(session_id) ||
            typeof participant_code !== 'string' ||
            !participant_code.startsWith('P-') ||
            !uuidRegex.test(participant_code.slice(2)) ||
            ![
                'page_view',
                'page_duration',
                'feature_used'
            ].includes(event_type) ||
            !paginasPermitidas.includes(page) ||

            (event_type === 'page_duration' &&
                (!Number.isInteger(duration_seconds) ||
                duration_seconds < 0 ||
                duration_seconds > 86400)) ||

            (event_type === 'feature_used' &&
                !acoesPermitidas[page]?.includes(action))
        ) {
            return res.status(400).json({
                error: 'Dados do log inválidos.'
            });
        }

        // Verificar se a sessão está ativa
        const { data: session, error: sessionError } = await db
            .from('testing_sessions')
            .select('id')
            .eq('id', session_id)
            .eq('participant_code', participant_code)
            .eq('status', 'iniciado')
            .eq('consent', true)
            .maybeSingle();

        if (sessionError) {
            console.error('Erro ao consultar sessão:', sessionError.code);
            return res.status(500).json({
                error: 'Não foi possível verificar a sessão.'
            });
        }

        if (!session) {
            return res.status(403).json({
                error: 'Sessão inválida ou inativa.'
            });
        }

        const { error } = await db
            .from('testing_logs')
            .insert({
                session_id,
                event_type,
                page,
                action: event_type === 'feature_used'
                    ? action
                    : event_type === 'page_view'
                        ? 'Acessou a página'
                        : 'Tempo de permanência',
                duration_seconds: event_type === 'page_duration'
                    ? duration_seconds
                    : null
            });

        if (error) {
            if (error.code === 'P0001' && [
                'SESSAO_NAO_ENCONTRADA',
                'CONSENTIMENTO_INVALIDO',
                'SESSAO_INATIVA'
            ].includes(error.message)) {
                return res.status(403).json({
                    error: 'Sessão inválida ou inativa.'
                });
            }

            console.error('Erro ao registrar log:', error.code);

            return res.status(500).json({
                error: 'Não foi possível registrar o log.'
            });
        }

        return res.status(201).json({
            success: true
        });

    } catch (error) {
        console.error('Erro no sistema de logs:', error.name);

        return res.status(500).json({
            error: 'Erro interno do servidor.'
        });
    }
});
// ==========================================
// REGISTRAR FEEDBACK E FINALIZAR A AVALIAÇÃO
// ==========================================

router.post('/feedback', async (req, res) => {
    try {
        const {
            session_id,
            participant_code,
            ease_of_use,
            satisfaction,
            interface_quality,
            navigation_ease,
            feature_usefulness,
            difficulties,
            suggestions
        } = req.body || {};

        // Validar identificação da sessão
        const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (
            typeof session_id !== 'string' ||
            !uuidRegex.test(session_id) ||
            typeof participant_code !== 'string' ||
            !participant_code.startsWith('P-') ||
            !uuidRegex.test(participant_code.slice(2))
        ) {
            return res.status(400).json({
                error: 'Identificação da sessão inválida.'
            });
        }

        // Validar as cinco notas
        const notas = [
            ease_of_use,
            satisfaction,
            interface_quality,
            navigation_ease,
            feature_usefulness
        ];

        const notasValidas = notas.every(
            nota =>
                Number.isInteger(nota) &&
                nota >= 1 &&
                nota <= 5
        );

        if (!notasValidas) {
            return res.status(400).json({
                error: 'Todas as notas devem estar entre 1 e 5.'
            });
        }

        // Validar os comentários opcionais
        const comentarios = [
            difficulties,
            suggestions
        ];

        const comentariosValidos = comentarios.every(
            comentario =>
                comentario == null ||
                (
                    typeof comentario === 'string' &&
                    comentario.length <= 2000
                )
        );

        if (!comentariosValidos) {
            return res.status(400).json({
                error: 'Os comentários devem ter até 2000 caracteres.'
            });
        }

        // Executar a função criada no Supabase
        const { data, error } = await db.rpc(
            'finalizar_avaliacao',
            {
                p_session_id: session_id,
                p_participant_code: participant_code,
                p_ease_of_use: ease_of_use,
                p_satisfaction: satisfaction,
                p_interface_quality: interface_quality,
                p_navigation_ease: navigation_ease,
                p_feature_usefulness: feature_usefulness,
                p_difficulties: difficulties?.trim() || null,
                p_suggestions: suggestions?.trim() || null
            }
        );

        // Tratar erros retornados pelo banco
        if (error) {
            if (
                error.message ===
                'SESSAO_INVALIDA_OU_ENCERRADA'
            ) {
                return res.status(403).json({
                    error: 'Sessão inválida ou já encerrada.'
                });
            }

            if (
                error.message ===
                'FEEDBACK_JA_REGISTRADO' ||
                error.code === '23505'
            ) {
                return res.status(409).json({
                    error: 'Esta sessão já possui um feedback.'
                });
            }

            if (
                error.message === 'NOTAS_INVALIDAS' ||
                error.message === 'COMENTARIOS_INVALIDOS'
            ) {
                return res.status(400).json({
                    error: 'Dados do feedback inválidos.'
                });
            }

            console.error(
                'Erro ao finalizar avaliação:',
                error.code
            );

            return res.status(500).json({
                error: 'Não foi possível finalizar a avaliação.'
            });
        }

        // Feedback registrado com sucesso
        return res.status(201).json({
            success: true,
            message: 'Avaliação concluída com sucesso!',
            result: data
        });

    } catch (error) {
        console.error(
            'Erro no sistema de feedback:',
            error.name
        );

        return res.status(500).json({
            error: 'Erro interno do servidor.'
        });
    }
});
// ==========================================
// INTERROMPER A PARTICIPAÇÃO NA AVALIAÇÃO
// ==========================================

router.post('/interrupt', async (req, res) => {

    try {

        const {
            session_id,
            participant_code
        } = req.body || {};

        const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (
            typeof session_id !== 'string' ||
            !uuidRegex.test(session_id) ||
            typeof participant_code !== 'string' ||
            !participant_code.startsWith('P-') ||
            !uuidRegex.test(participant_code.slice(2))
        ) {
            return res.status(400).json({
                error: 'Identificação da sessão inválida.'
            });
        }

        const { data, error } = await db.rpc(
            'interromper_avaliacao',
            {
                p_session_id: session_id,
                p_participant_code: participant_code
            }
        );

        if (error) {

            if (
                error.message ===
                'SESSAO_INVALIDA_OU_ENCERRADA'
            ) {
                return res.status(403).json({
                    error: 'Sessão inválida ou já encerrada.'
                });
            }

            console.error(
                'Erro ao interromper avaliação:',
                error.code
            );

            return res.status(500).json({
                error: 'Não foi possível interromper a avaliação.'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Participação interrompida com sucesso.',
            result: data
        });

    } catch (error) {

        console.error(
            'Erro no sistema de interrupção:',
            error.name
        );

        return res.status(500).json({
            error: 'Erro interno do servidor.'
        });
    }
});

module.exports = router;
